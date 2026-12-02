# backend/app/routes/sales.py
from datetime import datetime, timezone
from decimal import Decimal

from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import func, desc

from app.extensions import db
from app.models.sale import Sale, SaleItem, SaleStatus
from app.models.payment import Payment, PaymentMethod
from app.models.customer import Customer
from app.models.product import Product, ProductUnit
from app.models.stock_movement import MovementType
from app.schemas.sale_schema import SaleCreateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action
from app.utils.inventory import record_movement, lock_product

bp = Blueprint("sales", __name__, url_prefix="/api/sales")


def _generate_sale_reference() -> str:
    """SL-YYYYMMDD-NNNN — uses today's sale count + 1."""
    today = datetime.now(timezone.utc).strftime("%Y%m%d")
    count_today = Sale.query.filter(
        func.date(Sale.created_at) == func.current_date()
    ).count()
    return f"SL-{today}-{count_today + 1:04d}"


def _resolve_unit(product: Product, unit_name: str) -> tuple[str, Decimal]:
    if product.base_unit.strip().lower() == unit_name.strip().lower():
        return product.base_unit, Decimal("1.000")
    for u in product.units:
        if u.unit_name.strip().lower() == unit_name.strip().lower():
            return u.unit_name, Decimal(u.conversion_factor)
    raise ValueError(
        f"Unit '{unit_name}' not defined for product '{product.name}'."
    )


@bp.get("")
@require_login
def list_sales():
    page, per_page = get_pagination_args()
    status = request.args.get("status", "").strip().upper()
    customer_id = request.args.get("customer_id", type=int)
    cashier_id = request.args.get("cashier_id", type=int)
    q = request.args.get("q", "").strip()

    query = Sale.query

    # Salesperson can only see their own sales
    if g.current_user.role.value != "ADMINISTRATOR":
        query = query.filter(Sale.cashier_id == g.current_user.id)

    if status:
        try:
            query = query.filter(Sale.status == SaleStatus(status))
        except ValueError:
            return error(f"Invalid status '{status}'.", 422, code="INVALID_STATUS")
    if customer_id:
        query = query.filter(Sale.customer_id == customer_id)
    if cashier_id and g.current_user.role.value == "ADMINISTRATOR":
        query = query.filter(Sale.cashier_id == cashier_id)
    if q:
        query = query.filter(Sale.reference.ilike(f"%{q}%"))

    query = query.order_by(desc(Sale.created_at))
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([s.to_dict(include_items=False) for s in items], page, per_page, total)


@bp.get("/<int:sale_id>")
@require_login
def get_sale(sale_id):
    s = db.session.get(Sale, sale_id)
    if not s:
        return error("Sale not found.", 404, code="NOT_FOUND")

    # Salespeople can only see their own sales
    if g.current_user.role.value != "ADMINISTRATOR" and s.cashier_id != g.current_user.id:
        return error("You don't have permission to view this sale.", 403, code="FORBIDDEN")

    return ok(s.to_dict())


@bp.post("")
@require_login
def create_sale():
    """
    THE CROWN JEWEL. Atomic sale creation with stock deduction and payments.
    """
    try:
        data = SaleCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    customer = db.session.get(Customer, data["customer_id"])
    if not customer or not customer.is_active:
        return error("Customer not found or inactive.", 422, code="INVALID_CUSTOMER")

    try:
        # ---------- Build sale line items & check stock ----------
        sale = Sale(
            reference=_generate_sale_reference(),
            customer_id=customer.id,
            cashier_id=g.current_user.id,
            status=SaleStatus.COMPLETED,
            discount=data.get("discount") or Decimal("0.00"),
            notes=data.get("notes"),
        )
        db.session.add(sale)
        db.session.flush()  # get sale.id

        subtotal = Decimal("0.00")
        total_cost = Decimal("0.00")

        # Lock every product first to avoid deadlocks and guarantee stock math
        # is sequential, then build line items.
        locked_products: dict[int, Product] = {}
        for raw in data["items"]:
            pid = raw["product_id"]
            if pid in locked_products:
                raise ValueError(f"Duplicate product_id {pid} in sale items. Merge them first.")
            p = lock_product(pid)
            if not p or not p.is_active:
                raise ValueError(f"Product ID {pid} not found or inactive.")
            locked_products[pid] = p

        for raw in data["items"]:
            product = locked_products[raw["product_id"]]
            unit_name, factor = _resolve_unit(product, raw["unit_name"])
            qty = Decimal(raw["quantity"])
            base_qty = qty * factor

            if base_qty > Decimal(product.current_stock):
                raise ValueError(
                    f"Insufficient stock for '{product.name}'. "
                    f"Requested {base_qty} {product.base_unit}, "
                    f"available {product.current_stock}."
                )

            unit_price = Decimal(raw["unit_price"])
            line_total = (qty * factor * unit_price).quantize(Decimal("0.01"))
            line_cost = (base_qty * Decimal(product.average_cost)).quantize(Decimal("0.01"))

            subtotal += line_total
            total_cost += line_cost

            # Deduct stock via the movement engine
            record_movement(
                product=product,
                movement_type=MovementType.SALE_OUT,
                quantity_change=-base_qty,
                unit_cost=Decimal(product.average_cost),
                reference_type="SALE",
                reference_id=sale.id,
                notes=f"Sold {qty} {unit_name} of {product.name}",
                created_by_id=g.current_user.id,
            )

            # Create sale item with cost snapshot
            sale.items.append(SaleItem(
                product_id=product.id,
                unit_name=unit_name,
                quantity=qty,
                conversion_factor=factor,
                unit_price=unit_price,
                cost_at_sale=Decimal(product.average_cost),
                line_total=line_total,
            ))

        # ---------- Finalize totals ----------
        discount = Decimal(sale.discount)
        if discount > subtotal:
            raise ValueError(f"Discount (₦{discount}) cannot exceed subtotal (₦{subtotal}).")

        total = subtotal - discount
        sale.subtotal = subtotal
        sale.total = total
        sale.total_cost = total_cost

        # ---------- Payments ----------
        paid = Decimal("0.00")
        for p in (data.get("payments") or []):
            amt = Decimal(p["amount"])
            if amt > total - paid:
                raise ValueError(
                    f"Payment amount ₦{amt} exceeds remaining balance "
                    f"₦{total - paid}."
                )
            sale.payments.append(Payment(
                amount=amt,
                method=PaymentMethod(p["method"]),
                is_confirmed=True,
                reference=p.get("reference"),
                received_by_id=g.current_user.id,
            ))
            paid += amt

        # ---------- Credit handling ----------
        credit = total - paid
        if credit > 0:
            if customer.is_walk_in:
                # Walk-in customers can't take credit — walk-in balances must be 0.
                raise ValueError(
                    f"Walk-in customer cannot buy on credit. "
                    f"Please collect ₦{credit} in cash/card, or select a registered customer."
                )
            # Registered customer — check credit limit
            new_balance = Decimal(customer.outstanding_balance) + credit
            if new_balance > Decimal(customer.credit_limit):
                raise ValueError(
                    f"Credit limit exceeded. Customer owes ₦{customer.outstanding_balance}, "
                    f"credit limit ₦{customer.credit_limit}, "
                    f"this sale would add ₦{credit}."
                )
            customer.outstanding_balance = new_balance
            # Record the credit portion explicitly as a CREDIT method payment
            sale.payments.append(Payment(
                amount=credit,
                method=PaymentMethod.CREDIT,
                is_confirmed=True,  # confirmed as owed — balance updated
                notes="Unpaid portion recorded as customer debt",
                received_by_id=g.current_user.id,
            ))

        log_action(g.current_user.id, "SALE_CREATE", "Sale", sale.id,
                   {"reference": sale.reference, "total": str(total),
                    "paid": str(paid), "credit": str(credit)})
        db.session.commit()

    except ValueError as e:
        db.session.rollback()
        return error(str(e), 422, code="SALE_FAILED")
    except Exception:
        db.session.rollback()
        raise

    return created(sale.to_dict(), message="Sale completed.")


@bp.post("/<int:sale_id>/reverse")
@require_role("ADMINISTRATOR")
def reverse_sale(sale_id):
    """
    Reverse a completed sale:
    - Restore stock via CUSTOMER_RETURN_IN movement
    - If credit was extended, reduce customer.outstanding_balance by credit amount
    - Mark sale REVERSED, never delete it
    - All reversible in a single transaction
    """
    s = db.session.get(Sale, sale_id)
    if not s:
        return error("Sale not found.", 404, code="NOT_FOUND")
    if s.status != SaleStatus.COMPLETED:
        return error(f"Cannot reverse — sale is {s.status.value}.", 409, code="NOT_REVERSIBLE")

    try:
        # Restore stock for each item
        for item in s.items:
            product = lock_product(item.product_id)
            if not product:
                raise ValueError(f"Product {item.product_id} no longer exists.")

            record_movement(
                product=product,
                movement_type=MovementType.CUSTOMER_RETURN_IN,
                quantity_change=item.base_quantity,
                unit_cost=item.cost_at_sale,
                reference_type="SALE",
                reference_id=s.id,
                notes=f"Reversal of sale {s.reference}",
                created_by_id=g.current_user.id,
            )

        # Reduce customer debt if there was a credit payment
        credit_payment = next(
            (p for p in s.payments if p.method == PaymentMethod.CREDIT),
            None,
        )
        if credit_payment:
            customer = db.session.get(Customer, s.customer_id)
            if customer:
                customer.outstanding_balance = max(
                    Decimal("0.00"),
                    Decimal(customer.outstanding_balance) - Decimal(credit_payment.amount),
                )

        s.status = SaleStatus.REVERSED
        s.reversed_at = datetime.now(timezone.utc)
        s.reversed_by_id = g.current_user.id
        log_action(g.current_user.id, "SALE_REVERSE", "Sale", s.id,
                   {"reference": s.reference})
        db.session.commit()

    except ValueError as e:
        db.session.rollback()
        return error(str(e), 422, code="REVERSE_FAILED")
    except Exception:
        db.session.rollback()
        raise

    return ok(s.to_dict(), message="Sale reversed. Stock restored.")
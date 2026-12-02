# backend/app/routes/purchases.py
from datetime import datetime, timezone
from decimal import Decimal

from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import select, func

from app.extensions import db
from app.models.purchase import Purchase, PurchaseItem, PurchaseStatus
from app.models.supplier import Supplier
from app.models.product import Product, ProductUnit
from app.models.stock_movement import MovementType
from app.schemas.purchase_schema import PurchaseCreateSchema, PurchaseUpdateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action
from app.utils.inventory import record_movement, lock_product

bp = Blueprint("purchases", __name__, url_prefix="/api/purchases")


def _generate_reference() -> str:
    """PO-YYYYMMDD-NNNN. Uses COUNT for the day + 1. Safe under the transaction lock."""
    today = datetime.now(timezone.utc).strftime("%Y%m%d")
    count_today = Purchase.query.filter(
        func.date(Purchase.created_at) == func.current_date()
    ).count()
    return f"PO-{today}-{count_today + 1:04d}"


def _resolve_unit_and_factor(product: Product, unit_name: str) -> tuple[str, Decimal]:
    """Look up the unit for a product. Returns (canonical_unit_name, conversion_factor)."""
    # Base unit check
    if product.base_unit.strip().lower() == unit_name.strip().lower():
        return product.base_unit, Decimal("1.000")
    # Bulk unit check
    for u in product.units:
        if u.unit_name.strip().lower() == unit_name.strip().lower():
            return u.unit_name, Decimal(u.conversion_factor)
    raise ValueError(
        f"Unit '{unit_name}' is not defined for product '{product.name}'. "
        f"Available: {product.base_unit}"
        + (f", {', '.join(u.unit_name for u in product.units)}" if product.units else "")
    )


def _build_purchase_items(purchase: Purchase, items_data: list) -> Decimal:
    """Build PurchaseItem objects and return total cost."""
    total = Decimal("0.00")
    for raw in items_data:
        product = lock_product(raw["product_id"])
        if not product or not product.is_active:
            raise ValueError(f"Product {raw['product_id']} not found or inactive.")

        unit_name, factor = _resolve_unit_and_factor(product, raw["unit_name"])
        quantity = Decimal(raw["quantity"])
        unit_cost = Decimal(raw["unit_cost"])

        # line_total = quantity (in chosen unit) * conversion_factor * cost_per_base_unit
        line_total = quantity * factor * unit_cost
        total += line_total

        purchase.items.append(PurchaseItem(
            product_id=product.id,
            unit_name=unit_name,
            quantity=quantity,
            conversion_factor=factor,
            unit_cost=unit_cost,
            line_total=line_total,
        ))
    return total


# ------------- routes -------------

@bp.get("")
@require_login
def list_purchases():
    page, per_page = get_pagination_args()
    status = request.args.get("status", "").strip().upper()
    supplier_id = request.args.get("supplier_id", type=int)
    q = request.args.get("q", "").strip()

    query = Purchase.query
    if status:
        try:
            query = query.filter(Purchase.status == PurchaseStatus(status))
        except ValueError:
            return error(f"Invalid status '{status}'.", 422, code="INVALID_STATUS")
    if supplier_id:
        query = query.filter(Purchase.supplier_id == supplier_id)
    if q:
        query = query.filter(Purchase.reference.ilike(f"%{q}%"))

    query = query.order_by(Purchase.created_at.desc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([p.to_dict(include_items=False) for p in items], page, per_page, total)


@bp.get("/<int:purchase_id>")
@require_login
def get_purchase(purchase_id):
    p = db.session.get(Purchase, purchase_id)
    if not p:
        return error("Purchase not found.", 404, code="NOT_FOUND")
    return ok(p.to_dict())


@bp.post("")
@require_role("ADMINISTRATOR")
def create_purchase():
    try:
        data = PurchaseCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    supplier = db.session.get(Supplier, data["supplier_id"])
    if not supplier or not supplier.is_active:
        return error("Supplier not found or inactive.", 422, code="INVALID_SUPPLIER")

    purchase = Purchase(
        reference=_generate_reference(),
        supplier_id=supplier.id,
        status=PurchaseStatus.DRAFT,
        amount_paid=data.get("amount_paid") or Decimal("0.00"),
        notes=data.get("notes"),
        created_by_id=g.current_user.id,
    )
    db.session.add(purchase)
    db.session.flush()

    try:
        total = _build_purchase_items(purchase, data["items"])
    except ValueError as e:
        db.session.rollback()
        return error(str(e), 422, code="INVALID_ITEM")

    purchase.total_cost = total

    if Decimal(purchase.amount_paid) > total:
        db.session.rollback()
        return error(
            "Amount paid cannot exceed total cost.", 422, code="OVERPAID"
        )

    log_action(g.current_user.id, "PURCHASE_CREATE", "Purchase", purchase.id,
               {"reference": purchase.reference, "total": str(total)})
    db.session.commit()
    return created(purchase.to_dict(), message="Purchase created as draft.")


@bp.put("/<int:purchase_id>")
@require_role("ADMINISTRATOR")
def update_purchase(purchase_id):
    p = db.session.get(Purchase, purchase_id)
    if not p:
        return error("Purchase not found.", 404, code="NOT_FOUND")
    if p.status != PurchaseStatus.DRAFT:
        return error("Only DRAFT purchases can be edited.", 409, code="NOT_DRAFT")

    try:
        data = PurchaseUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if "items" in data:
        # Replace all items
        for it in list(p.items):
            db.session.delete(it)
        db.session.flush()
        try:
            total = _build_purchase_items(p, data["items"])
        except ValueError as e:
            db.session.rollback()
            return error(str(e), 422, code="INVALID_ITEM")
        p.total_cost = total

    if "amount_paid" in data:
        p.amount_paid = data["amount_paid"]
        if Decimal(p.amount_paid) > Decimal(p.total_cost):
            db.session.rollback()
            return error("Amount paid cannot exceed total cost.", 422, code="OVERPAID")

    if "notes" in data:
        p.notes = data["notes"]

    log_action(g.current_user.id, "PURCHASE_UPDATE", "Purchase", p.id)
    db.session.commit()
    return ok(p.to_dict(), message="Purchase updated.")


@bp.post("/<int:purchase_id>/receive")
@require_role("ADMINISTRATOR")
def receive_purchase(purchase_id):
    """
    THE KEY ENDPOINT.
    Atomically: marks purchase RECEIVED, increments stock, updates weighted average,
    writes a stock_movements row per item.
    """
    p = db.session.get(Purchase, purchase_id)
    if not p:
        return error("Purchase not found.", 404, code="NOT_FOUND")
    if p.status == PurchaseStatus.RECEIVED:
        return error("This purchase has already been received.", 409, code="ALREADY_RECEIVED")
    if p.status == PurchaseStatus.CANCELLED:
        return error("Cannot receive a cancelled purchase.", 409, code="CANCELLED")
    if not p.items:
        return error("Purchase has no items to receive.", 422, code="EMPTY")

    try:
        # Re-lock products to prevent concurrent stock races
        for item in p.items:
            product = lock_product(item.product_id)
            if not product:
                raise ValueError(f"Product {item.product_id} no longer exists.")

            # Base quantity = quantity (in chosen unit) * conversion_factor
            base_qty = Decimal(item.quantity) * Decimal(item.conversion_factor)

            record_movement(
                product=product,
                movement_type=MovementType.PURCHASE_IN,
                quantity_change=base_qty,
                unit_cost=Decimal(item.unit_cost),
                reference_type="PURCHASE",
                reference_id=p.id,
                notes=f"Received {item.quantity} {item.unit_name} of {product.name}",
                created_by_id=g.current_user.id,
            )

        p.status = PurchaseStatus.RECEIVED
        p.received_at = datetime.now(timezone.utc)
        p.received_by_id = g.current_user.id

        log_action(g.current_user.id, "PURCHASE_RECEIVE", "Purchase", p.id,
                   {"reference": p.reference})
        db.session.commit()

    except ValueError as e:
        db.session.rollback()
        return error(str(e), 422, code="RECEIVE_FAILED")
    except Exception as e:
        db.session.rollback()
        raise

    return ok(p.to_dict(), message="Purchase received. Stock updated.")


@bp.post("/<int:purchase_id>/cancel")
@require_role("ADMINISTRATOR")
def cancel_purchase(purchase_id):
    p = db.session.get(Purchase, purchase_id)
    if not p:
        return error("Purchase not found.", 404, code="NOT_FOUND")
    if p.status == PurchaseStatus.RECEIVED:
        return error("Cannot cancel a received purchase.", 409, code="ALREADY_RECEIVED")
    if p.status == PurchaseStatus.CANCELLED:
        return error("Already cancelled.", 409, code="ALREADY_CANCELLED")

    p.status = PurchaseStatus.CANCELLED
    log_action(g.current_user.id, "PURCHASE_CANCEL", "Purchase", p.id)
    db.session.commit()
    return ok(p.to_dict(), message="Purchase cancelled.")
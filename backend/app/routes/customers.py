# backend/app/routes/customers.py
from decimal import Decimal

from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import or_, func

from app.extensions import db
from app.models.customer import Customer
from app.models.payment import Payment, PaymentMethod
from app.schemas.customer_schema import (
    CustomerCreateSchema, CustomerUpdateSchema, CustomerPaymentSchema,
)
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("customers", __name__, url_prefix="/api/customers")


@bp.get("")
@require_login
def list_customers():
    page, per_page = get_pagination_args()
    q = request.args.get("q", "").strip()
    active_only = request.args.get("active_only", "false").lower() == "true"
    has_debt = request.args.get("has_debt", "false").lower() == "true"

    query = Customer.query
    if active_only:
        query = query.filter(Customer.is_active.is_(True))
    if has_debt:
        query = query.filter(Customer.outstanding_balance > 0)
    if q:
        like = f"%{q}%"
        query = query.filter(
            or_(Customer.name.ilike(like), Customer.phone.ilike(like), Customer.email.ilike(like))
        )

    query = query.order_by(Customer.name.asc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([c.to_dict() for c in items], page, per_page, total)


@bp.get("/<int:customer_id>")
@require_login
def get_customer(customer_id):
    c = db.session.get(Customer, customer_id)
    if not c:
        return error("Customer not found.", 404, code="NOT_FOUND")
    return ok(c.to_dict())


@bp.post("")
@require_login
def create_customer():
    """Any logged-in user can create a customer (e.g., during checkout)."""
    try:
        data = CustomerCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    # Prevent duplicate walk-in naming
    if data["name"].strip().lower() == "walk-in customer":
        return error("Cannot create another 'Walk-in Customer'.", 409, code="RESERVED_NAME")

    c = Customer(
        name=data["name"].strip(),
        phone=data.get("phone"),
        email=data.get("email"),
        address=data.get("address"),
        credit_limit=data.get("credit_limit") or Decimal("0.00"),
        outstanding_balance=Decimal("0.00"),
        notes=data.get("notes"),
    )
    db.session.add(c)
    log_action(g.current_user.id, "CUSTOMER_CREATE", "Customer", None, {"name": c.name})
    db.session.commit()
    return created(c.to_dict(), message="Customer created.")


@bp.put("/<int:customer_id>")
@require_role("ADMINISTRATOR")
def update_customer(customer_id):
    c = db.session.get(Customer, customer_id)
    if not c:
        return error("Customer not found.", 404, code="NOT_FOUND")
    if c.is_walk_in:
        return error("Cannot modify the Walk-in Customer.", 409, code="RESERVED")

    try:
        data = CustomerUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    for field in ("name", "phone", "email", "address", "credit_limit", "notes", "is_active"):
        if field in data:
            setattr(c, field, data[field])

    log_action(g.current_user.id, "CUSTOMER_UPDATE", "Customer", c.id, data)
    db.session.commit()
    return ok(c.to_dict(), message="Customer updated.")


@bp.delete("/<int:customer_id>")
@require_role("ADMINISTRATOR")
def deactivate_customer(customer_id):
    c = db.session.get(Customer, customer_id)
    if not c:
        return error("Customer not found.", 404, code="NOT_FOUND")
    if c.is_walk_in:
        return error("Cannot deactivate the Walk-in Customer.", 409, code="RESERVED")
    if Decimal(c.outstanding_balance) > 0:
        return error(
            f"Cannot deactivate — customer owes ₦{c.outstanding_balance}.",
            409, code="HAS_DEBT",
        )
    c.is_active = False
    log_action(g.current_user.id, "CUSTOMER_DEACTIVATE", "Customer", c.id)
    db.session.commit()
    return ok(message="Customer deactivated.")


@bp.post("/<int:customer_id>/payments")
@require_login
def record_debt_payment(customer_id):
    """Record a payment against a customer's outstanding balance (outside a specific sale)."""
    c = db.session.get(Customer, customer_id)
    if not c:
        return error("Customer not found.", 404, code="NOT_FOUND")

    try:
        data = CustomerPaymentSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    amount = Decimal(data["amount"])
    if amount > Decimal(c.outstanding_balance):
        return error(
            f"Payment (₦{amount}) exceeds outstanding balance (₦{c.outstanding_balance}).",
            422, code="OVERPAYMENT",
        )

    c.outstanding_balance = Decimal(c.outstanding_balance) - amount
    # Note: we don't create a Payment row here because that requires a sale_id.
    # In a future enhancement we'd add a customer_payments table. For now,
    # we audit-log the payment with all details.
    log_action(
        g.current_user.id, "CUSTOMER_DEBT_PAYMENT", "Customer", c.id,
        {"amount": str(amount), "method": data["method"], "notes": data.get("notes")},
    )
    db.session.commit()
    return ok(
        {"new_balance": str(c.outstanding_balance)},
        message=f"Payment of ₦{amount} recorded.",
    )
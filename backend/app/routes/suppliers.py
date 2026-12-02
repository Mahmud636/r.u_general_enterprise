# backend/app/routes/suppliers.py
from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import or_, func

from app.extensions import db
from app.models.supplier import Supplier
from app.models.purchase import Purchase, PurchaseStatus
from app.schemas.supplier_schema import SupplierCreateSchema, SupplierUpdateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("suppliers", __name__, url_prefix="/api/suppliers")


@bp.get("")
@require_login
def list_suppliers():
    page, per_page = get_pagination_args()
    q = request.args.get("q", "").strip()
    active_only = request.args.get("active_only", "false").lower() == "true"

    query = Supplier.query
    if active_only:
        query = query.filter(Supplier.is_active.is_(True))
    if q:
        like = f"%{q}%"
        query = query.filter(
            or_(Supplier.name.ilike(like), Supplier.phone.ilike(like), Supplier.email.ilike(like))
        )

    query = query.order_by(Supplier.name.asc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([s.to_dict() for s in items], page, per_page, total)


@bp.get("/<int:supplier_id>")
@require_login
def get_supplier(supplier_id):
    s = db.session.get(Supplier, supplier_id)
    if not s:
        return error("Supplier not found.", 404, code="NOT_FOUND")
    return ok(s.to_dict())


@bp.post("")
@require_role("ADMINISTRATOR")
def create_supplier():
    try:
        data = SupplierCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if Supplier.query.filter(func.lower(Supplier.name) == data["name"].lower()).first():
        return error("A supplier with this name already exists.", 409, code="DUPLICATE_NAME")

    s = Supplier(
        name=data["name"].strip(),
        contact_person=data.get("contact_person"),
        phone=data.get("phone"),
        email=data.get("email"),
        address=data.get("address"),
        notes=data.get("notes"),
    )
    db.session.add(s)
    log_action(g.current_user.id, "SUPPLIER_CREATE", "Supplier", None, {"name": s.name})
    db.session.commit()
    return created(s.to_dict(), message="Supplier created.")


@bp.put("/<int:supplier_id>")
@require_role("ADMINISTRATOR")
def update_supplier(supplier_id):
    s = db.session.get(Supplier, supplier_id)
    if not s:
        return error("Supplier not found.", 404, code="NOT_FOUND")

    try:
        data = SupplierUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if "name" in data and data["name"].strip().lower() != s.name.lower():
        if Supplier.query.filter(
            func.lower(Supplier.name) == data["name"].lower(), Supplier.id != s.id
        ).first():
            return error("A supplier with this name already exists.", 409, code="DUPLICATE_NAME")
        s.name = data["name"].strip()

    for field in ("contact_person", "phone", "email", "address", "notes", "is_active"):
        if field in data:
            setattr(s, field, data[field])

    log_action(g.current_user.id, "SUPPLIER_UPDATE", "Supplier", s.id, data)
    db.session.commit()
    return ok(s.to_dict(), message="Supplier updated.")


@bp.delete("/<int:supplier_id>")
@require_role("ADMINISTRATOR")
def deactivate_supplier(supplier_id):
    s = db.session.get(Supplier, supplier_id)
    if not s:
        return error("Supplier not found.", 404, code="NOT_FOUND")

    # Block if there are non-cancelled purchases — preserves history
    active_purchases = Purchase.query.filter(
        Purchase.supplier_id == s.id,
        Purchase.status != PurchaseStatus.CANCELLED,
    ).count()
    if active_purchases > 0:
        return error(
            f"Cannot deactivate — {active_purchases} purchase(s) exist for this supplier.",
            409, code="SUPPLIER_IN_USE",
        )

    s.is_active = False
    log_action(g.current_user.id, "SUPPLIER_DEACTIVATE", "Supplier", s.id)
    db.session.commit()
    return ok(message="Supplier deactivated.")
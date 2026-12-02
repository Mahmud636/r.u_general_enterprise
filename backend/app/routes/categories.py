# backend/app/routes/categories.py
from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import or_, func

from app.extensions import db
from app.models.category import Category
from app.models.product import Product
from app.schemas.product_schema import CategoryCreateSchema, CategoryUpdateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("categories", __name__, url_prefix="/api/categories")


@bp.get("")
@require_login
def list_categories():
    page, per_page = get_pagination_args()
    q = request.args.get("q", "").strip()
    active_only = request.args.get("active_only", "false").lower() == "true"

    query = Category.query
    if active_only:
        query = query.filter(Category.is_active.is_(True))
    if q:
        query = query.filter(Category.name.ilike(f"%{q}%"))

    query = query.order_by(Category.name.asc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([c.to_dict() for c in items], page, per_page, total)


@bp.get("/<int:category_id>")
@require_login
def get_category(category_id):
    cat = db.session.get(Category, category_id)
    if not cat:
        return error("Category not found.", 404, code="NOT_FOUND")
    return ok(cat.to_dict())


@bp.post("")
@require_role("ADMINISTRATOR")
def create_category():
    try:
        data = CategoryCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if Category.query.filter(func.lower(Category.name) == data["name"].lower()).first():
        return error("A category with this name already exists.", 409, code="DUPLICATE_NAME")

    cat = Category(name=data["name"].strip(), description=data.get("description"))
    db.session.add(cat)
    log_action(g.current_user.id, "CATEGORY_CREATE", "Category", None, {"name": cat.name})
    db.session.commit()
    return created(cat.to_dict(), message="Category created.")


@bp.put("/<int:category_id>")
@require_role("ADMINISTRATOR")
def update_category(category_id):
    cat = db.session.get(Category, category_id)
    if not cat:
        return error("Category not found.", 404, code="NOT_FOUND")

    try:
        data = CategoryUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if "name" in data and data["name"].strip().lower() != cat.name.lower():
        if Category.query.filter(
            func.lower(Category.name) == data["name"].lower(), Category.id != cat.id
        ).first():
            return error("A category with this name already exists.", 409, code="DUPLICATE_NAME")
        cat.name = data["name"].strip()

    if "description" in data:
        cat.description = data["description"]
    if "is_active" in data:
        cat.is_active = data["is_active"]

    log_action(g.current_user.id, "CATEGORY_UPDATE", "Category", cat.id, data)
    db.session.commit()
    return ok(cat.to_dict(), message="Category updated.")


@bp.delete("/<int:category_id>")
@require_role("ADMINISTRATOR")
def deactivate_category(category_id):
    cat = db.session.get(Category, category_id)
    if not cat:
        return error("Category not found.", 404, code="NOT_FOUND")

    active_count = Product.query.filter_by(category_id=cat.id, is_active=True).count()
    if active_count > 0:
        return error(
            f"Cannot deactivate — {active_count} active product(s) use this category. "
            "Reassign or deactivate them first.",
            409, code="CATEGORY_IN_USE",
        )

    cat.is_active = False
    log_action(g.current_user.id, "CATEGORY_DEACTIVATE", "Category", cat.id)
    db.session.commit()
    return ok(message="Category deactivated.")
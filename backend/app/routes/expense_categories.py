# backend/app/routes/expense_categories.py
from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import func

from app.extensions import db
from app.models.expense import ExpenseCategory
from app.schemas.expense_schema import (
    ExpenseCategoryCreateSchema, ExpenseCategoryUpdateSchema,
)
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("expense_categories", __name__, url_prefix="/api/expense-categories")


@bp.get("")
@require_login
def list_categories():
    page, per_page = get_pagination_args()
    active_only = request.args.get("active_only", "true").lower() == "true"
    q = request.args.get("q", "").strip()

    query = ExpenseCategory.query
    if active_only:
        query = query.filter(ExpenseCategory.is_active.is_(True))
    if q:
        query = query.filter(ExpenseCategory.name.ilike(f"%{q}%"))
    query = query.order_by(ExpenseCategory.name.asc())

    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([c.to_dict() for c in items], page, per_page, total)


@bp.post("")
@require_role("ADMINISTRATOR")
def create_category():
    try:
        data = ExpenseCategoryCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if ExpenseCategory.query.filter(func.lower(ExpenseCategory.name) == data["name"].lower()).first():
        return error("A category with this name already exists.", 409, code="DUPLICATE_NAME")

    cat = ExpenseCategory(name=data["name"].strip(), description=data.get("description"))
    db.session.add(cat)
    log_action(g.current_user.id, "EXPENSE_CATEGORY_CREATE", "ExpenseCategory", None, {"name": cat.name})
    db.session.commit()
    return created(cat.to_dict(), message="Category created.")


@bp.put("/<int:category_id>")
@require_role("ADMINISTRATOR")
def update_category(category_id):
    cat = db.session.get(ExpenseCategory, category_id)
    if not cat:
        return error("Category not found.", 404, code="NOT_FOUND")

    try:
        data = ExpenseCategoryUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if "name" in data and data["name"].strip().lower() != cat.name.lower():
        if ExpenseCategory.query.filter(
            func.lower(ExpenseCategory.name) == data["name"].lower(),
            ExpenseCategory.id != cat.id,
        ).first():
            return error("A category with this name already exists.", 409, code="DUPLICATE_NAME")
        cat.name = data["name"].strip()

    if "description" in data:
        cat.description = data["description"]
    if "is_active" in data:
        cat.is_active = data["is_active"]

    log_action(g.current_user.id, "EXPENSE_CATEGORY_UPDATE", "ExpenseCategory", cat.id, data)
    db.session.commit()
    return ok(cat.to_dict(), message="Category updated.")


@bp.delete("/<int:category_id>")
@require_role("ADMINISTRATOR")
def deactivate_category(category_id):
    cat = db.session.get(ExpenseCategory, category_id)
    if not cat:
        return error("Category not found.", 404, code="NOT_FOUND")

    # Block if any expenses reference this category
    used = cat.expenses.count()
    if used > 0:
        return error(
            f"Cannot deactivate — {used} expense(s) use this category.",
            409, code="CATEGORY_IN_USE",
        )

    cat.is_active = False
    log_action(g.current_user.id, "EXPENSE_CATEGORY_DEACTIVATE", "ExpenseCategory", cat.id)
    db.session.commit()
    return ok(message="Category deactivated.")
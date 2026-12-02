# backend/app/routes/expenses.py
from datetime import datetime, timezone, timedelta, date, time
from decimal import Decimal
from zoneinfo import ZoneInfo

from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import desc, func

from app.extensions import db
from app.models.expense import Expense, ExpenseCategory, PaymentMethod as ExpensePaymentMethod
from app.schemas.expense_schema import ExpenseCreateSchema, ExpenseUpdateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("expenses", __name__, url_prefix="/api/expenses")

LAGOS = ZoneInfo("Africa/Lagos")


def _lagos_day_start(d: date | None = None) -> datetime:
    """Return the start-of-day in Africa/Lagos as a UTC-aware datetime."""
    if d is None:
        d = datetime.now(LAGOS).date()
    local_midnight = datetime.combine(d, time.min, tzinfo=LAGOS)
    return local_midnight.astimezone(timezone.utc)


def _lagos_week_start(d: date | None = None) -> datetime:
    if d is None:
        d = datetime.now(LAGOS).date()
    monday = d - timedelta(days=d.weekday())
    return _lagos_day_start(monday)


def _lagos_month_start(d: date | None = None) -> datetime:
    if d is None:
        d = datetime.now(LAGOS).date()
    first = d.replace(day=1)
    return _lagos_day_start(first)


def _lagos_year_start(d: date | None = None) -> datetime:
    if d is None:
        d = datetime.now(LAGOS).date()
    first = d.replace(month=1, day=1)
    return _lagos_day_start(first)


def _parse_date_arg(value: str):
    """Parse YYYY-MM-DD → start-of-day UTC in Lagos timezone."""
    try:
        d = datetime.strptime(value, "%Y-%m-%d").date()
        return _lagos_day_start(d)
    except ValueError:
        return None


@bp.get("")
@require_login
def list_expenses():
    page, per_page = get_pagination_args()
    category_id = request.args.get("category_id", type=int)
    q = request.args.get("q", "").strip()
    date_from = request.args.get("date_from", "").strip()
    date_to = request.args.get("date_to", "").strip()

    query = Expense.query
    if category_id:
        query = query.filter(Expense.category_id == category_id)
    if q:
        query = query.filter(Expense.description.ilike(f"%{q}%"))
    if date_from:
        dt = _parse_date_arg(date_from)
        if not dt:
            return error("Invalid date_from format.", 422, code="INVALID_DATE")
        query = query.filter(Expense.expense_date >= dt)
    if date_to:
        dt = _parse_date_arg(date_to)
        if not dt:
            return error("Invalid date_to format.", 422, code="INVALID_DATE")
        # Inclusive: end of that day in Lagos
        query = query.filter(Expense.expense_date < dt + timedelta(days=1))

    total = query.count()

    # Total for filtered set — computed BEFORE pagination
    total_amount = db.session.query(func.coalesce(func.sum(Expense.amount), 0)) \
        .filter(query.whereclause).scalar() if query.whereclause is not None \
        else db.session.query(func.coalesce(func.sum(Expense.amount), 0)).scalar()
    total_amount = total_amount or Decimal("0.00")

    query = query.order_by(desc(Expense.expense_date), desc(Expense.id))
    items = query.offset((page - 1) * per_page).limit(per_page).all()

    return ok({
        "items": [e.to_dict() for e in items],
        "pagination": {
            "page": page, "per_page": per_page, "total": total,
            "pages": (total + per_page - 1) // per_page,
        },
        "total_amount": str(total_amount),
    })


@bp.get("/<int:expense_id>")
@require_login
def get_expense(expense_id):
    e = db.session.get(Expense, expense_id)
    if not e:
        return error("Expense not found.", 404, code="NOT_FOUND")
    return ok(e.to_dict())


@bp.post("")
@require_login
def create_expense():
    try:
        data = ExpenseCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    cat = db.session.get(ExpenseCategory, data["category_id"])
    if not cat or not cat.is_active:
        return error("Category not found or inactive.", 422, code="INVALID_CATEGORY")

    try:
        pm = ExpensePaymentMethod(data["payment_method"])
    except ValueError:
        return error("Invalid payment_method.", 422, code="INVALID_METHOD")

    expense = Expense(
        category_id=cat.id,
        amount=data["amount"],
        description=data["description"],
        expense_date=data["expense_date"],
        payment_method=pm,
        reference=data.get("reference"),
        notes=data.get("notes"),
        recorded_by_id=g.current_user.id,
    )
    db.session.add(expense)
    log_action(g.current_user.id, "EXPENSE_CREATE", "Expense", None,
               {"amount": str(expense.amount), "category": cat.name})
    db.session.commit()
    return created(expense.to_dict(), message="Expense recorded.")


@bp.put("/<int:expense_id>")
@require_role("ADMINISTRATOR")
def update_expense(expense_id):
    e = db.session.get(Expense, expense_id)
    if not e:
        return error("Expense not found.", 404, code="NOT_FOUND")

    try:
        data = ExpenseUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as err:
        return error("Invalid input.", 422, details=err.messages)

    if "category_id" in data:
        cat = db.session.get(ExpenseCategory, data["category_id"])
        if not cat or not cat.is_active:
            return error("Category not found or inactive.", 422, code="INVALID_CATEGORY")
        e.category_id = data["category_id"]

    if "payment_method" in data:
        try:
            e.payment_method = ExpensePaymentMethod(data["payment_method"])
        except ValueError:
            return error("Invalid payment_method.", 422, code="INVALID_METHOD")

    for field in ("amount", "description", "expense_date", "reference", "notes"):
        if field in data:
            setattr(e, field, data[field])

    log_action(g.current_user.id, "EXPENSE_UPDATE", "Expense", e.id, data)
    db.session.commit()
    return ok(e.to_dict(), message="Expense updated.")


@bp.delete("/<int:expense_id>")
@require_role("ADMINISTRATOR")
def delete_expense(expense_id):
    e = db.session.get(Expense, expense_id)
    if not e:
        return error("Expense not found.", 404, code="NOT_FOUND")

    log_action(g.current_user.id, "EXPENSE_DELETE", "Expense", e.id,
               {"amount": str(e.amount), "description": e.description})
    db.session.delete(e)
    db.session.commit()
    return ok(message="Expense deleted.")


@bp.get("/summary")
@require_login
def expense_summary():
    """Today, this week, this month, this year totals — computed in Lagos timezone."""

    def sum_since(start_dt: datetime) -> Decimal:
        result = db.session.query(func.coalesce(func.sum(Expense.amount), 0)) \
            .filter(Expense.expense_date >= start_dt).scalar()
        return result or Decimal("0.00")

    return ok({
        "today": str(sum_since(_lagos_day_start())),
        "this_week": str(sum_since(_lagos_week_start())),
        "this_month": str(sum_since(_lagos_month_start())),
        "this_year": str(sum_since(_lagos_year_start())),
    })
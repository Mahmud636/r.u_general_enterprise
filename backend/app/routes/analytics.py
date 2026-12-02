# backend/app/routes/analytics.py
from datetime import datetime, timezone, timedelta, date, time
from decimal import Decimal
from zoneinfo import ZoneInfo

from flask import Blueprint, request
from sqlalchemy import func, desc

from app.extensions import db
from app.models.sale import Sale, SaleItem, SaleStatus
from app.models.purchase import Purchase, PurchaseStatus
from app.models.expense import Expense, ExpenseCategory
from app.models.product import Product
from app.models.customer import Customer
from app.models.supplier import Supplier
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, error

bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")

LAGOS = ZoneInfo("Africa/Lagos")


# ---------- helpers ----------

def _lagos_day_start(d: date | None = None) -> datetime:
    if d is None:
        d = datetime.now(LAGOS).date()
    return datetime.combine(d, time.min, tzinfo=LAGOS).astimezone(timezone.utc)


def _lagos_month_start(d: date | None = None) -> datetime:
    if d is None:
        d = datetime.now(LAGOS).date()
    return _lagos_day_start(d.replace(day=1))


def _parse_date(s: str | None) -> date | None:
    if not s:
        return None
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError:
        return None


def _range_from_args():
    start_s = request.args.get("date_from", "").strip()
    end_s = request.args.get("date_to", "").strip()

    if start_s and not _parse_date(start_s):
        raise ValueError("Invalid date_from.")
    if end_s and not _parse_date(end_s):
        raise ValueError("Invalid date_to.")

    start_d = _parse_date(start_s) if start_s else datetime.now(LAGOS).date().replace(day=1)
    end_d = _parse_date(end_s) if end_s else datetime.now(LAGOS).date()

    start_dt = _lagos_day_start(start_d)
    end_dt = _lagos_day_start(end_d) + timedelta(days=1)
    return start_dt, end_dt, start_d, end_d


def _sum_completed_sales(start_dt, end_dt) -> dict:
    q = db.session.query(
        func.coalesce(func.sum(Sale.total), 0).label("revenue"),
        func.coalesce(func.sum(Sale.total_cost), 0).label("cost"),
        func.count(Sale.id).label("count"),
    ).filter(
        Sale.status == SaleStatus.COMPLETED,
        Sale.created_at >= start_dt,
        Sale.created_at < end_dt,
    ).one()
    revenue = q.revenue or Decimal("0.00")
    cost = q.cost or Decimal("0.00")
    return {
        "revenue": str(revenue),
        "cost": str(cost),
        "gross_profit": str(Decimal(revenue) - Decimal(cost)),
        "count": int(q.count or 0),
    }


def _sum_expenses(start_dt, end_dt) -> Decimal:
    result = db.session.query(func.coalesce(func.sum(Expense.amount), 0)).filter(
        Expense.expense_date >= start_dt,
        Expense.expense_date < end_dt,
    ).scalar()
    return result or Decimal("0.00")


def _line_cost_expr():
    """SQL expression equivalent of SaleItem.line_cost:
       quantity * conversion_factor * cost_at_sale."""
    return SaleItem.quantity * SaleItem.conversion_factor * SaleItem.cost_at_sale


def _line_revenue_expr():
    """SQL expression equivalent of SaleItem.line_total."""
    return SaleItem.quantity * SaleItem.conversion_factor * SaleItem.unit_price


# ---------- endpoints ----------

@bp.get("/dashboard")
@require_login
def dashboard():
    now = datetime.now(LAGOS).date()
    today_start = _lagos_day_start(now)
    today_end = today_start + timedelta(days=1)
    month_start = _lagos_month_start(now)

    today_sales = _sum_completed_sales(today_start, today_end)
    month_sales = _sum_completed_sales(month_start, today_end)
    month_expenses = _sum_expenses(month_start, today_end)
    month_net = Decimal(month_sales["gross_profit"]) - month_expenses

    inv = db.session.query(
        func.coalesce(func.sum(Product.current_stock * Product.average_cost), 0)
    ).filter(Product.is_active.is_(True)).scalar() or Decimal("0.00")

    retail = db.session.query(
        func.coalesce(func.sum(Product.current_stock * Product.selling_price), 0)
    ).filter(Product.is_active.is_(True)).scalar() or Decimal("0.00")

    debt = db.session.query(func.coalesce(func.sum(Customer.outstanding_balance), 0)).scalar() or Decimal("0.00")

    low_stock = db.session.query(func.count(Product.id)).filter(
        Product.is_active.is_(True),
        Product.minimum_stock > 0,
        Product.current_stock <= Product.minimum_stock,
        Product.current_stock > 0,
    ).scalar() or 0
    out_of_stock = db.session.query(func.count(Product.id)).filter(
        Product.is_active.is_(True),
        Product.current_stock <= 0,
    ).scalar() or 0

    recent_sales = db.session.query(Sale).order_by(desc(Sale.created_at)).limit(5).all()

    best = db.session.query(
        Product.name,
        func.sum(_line_revenue_expr()).label("revenue"),
        func.sum(SaleItem.quantity).label("qty"),
    ).join(SaleItem, SaleItem.product_id == Product.id) \
     .join(Sale, Sale.id == SaleItem.sale_id) \
     .filter(
        Sale.status == SaleStatus.COMPLETED,
        Sale.created_at >= month_start,
        Sale.created_at < today_end,
     ).group_by(Product.id, Product.name) \
      .order_by(desc("revenue")).limit(5).all()

    return ok({
        "today": {
            "sales_revenue": today_sales["revenue"],
            "gross_profit": today_sales["gross_profit"],
            "sales_count": today_sales["count"],
        },
        "this_month": {
            "sales_revenue": month_sales["revenue"],
            "gross_profit": month_sales["gross_profit"],
            "sales_count": month_sales["count"],
            "expenses": str(month_expenses),
            "net_profit": str(month_net),
        },
        "inventory": {
            "cost_value": str(inv),
            "retail_value": str(retail),
            "potential_margin": str(retail - inv),
        },
        "customers": {
            "total_debt": str(debt),
        },
        "alerts": {
            "low_stock_count": int(low_stock),
            "out_of_stock_count": int(out_of_stock),
        },
        "recent_sales": [s.to_dict(include_items=False) for s in recent_sales],
        "best_sellers_this_month": [
            {"product_name": r.name, "revenue": str(r.revenue), "quantity": str(r.qty)}
            for r in best
        ],
    })


@bp.get("/sales")
@require_role("ADMINISTRATOR")
def sales_report():
    try:
        start_dt, end_dt, start_d, end_d = _range_from_args()
    except ValueError as e:
        return error(str(e), 422, code="INVALID_DATE")

    result = _sum_completed_sales(start_dt, end_dt)
    expenses = _sum_expenses(start_dt, end_dt)
    net_profit = Decimal(result["gross_profit"]) - expenses

    daily = db.session.query(
        func.date(Sale.created_at).label("day"),
        func.coalesce(func.sum(Sale.total), 0).label("revenue"),
        func.coalesce(func.sum(Sale.total_cost), 0).label("cost"),
        func.count(Sale.id).label("count"),
    ).filter(
        Sale.status == SaleStatus.COMPLETED,
        Sale.created_at >= start_dt,
        Sale.created_at < end_dt,
    ).group_by(func.date(Sale.created_at)).order_by("day").all()

    return ok({
        "period": {"from": start_d.isoformat(), "to": end_d.isoformat()},
        "total_revenue": result["revenue"],
        "total_cost": result["cost"],
        "gross_profit": result["gross_profit"],
        "total_expenses": str(expenses),
        "net_profit": str(net_profit),
        "sales_count": result["count"],
        "daily_breakdown": [
            {
                "date": str(r.day),
                "revenue": str(r.revenue),
                "cost": str(r.cost),
                "profit": str(Decimal(r.revenue) - Decimal(r.cost)),
                "sales_count": int(r.count),
            }
            for r in daily
        ],
    })


@bp.get("/profit-loss")
@require_role("ADMINISTRATOR")
def profit_loss():
    try:
        start_dt, end_dt, start_d, end_d = _range_from_args()
    except ValueError as e:
        return error(str(e), 422, code="INVALID_DATE")

    sales = _sum_completed_sales(start_dt, end_dt)
    expenses = _sum_expenses(start_dt, end_dt)
    revenue = Decimal(sales["revenue"])
    cogs = Decimal(sales["cost"])
    gross = revenue - cogs
    net = gross - expenses

    by_cat = db.session.query(
        ExpenseCategory.name,
        func.coalesce(func.sum(Expense.amount), 0).label("amount"),
    ).join(Expense, Expense.category_id == ExpenseCategory.id).filter(
        Expense.expense_date >= start_dt,
        Expense.expense_date < end_dt,
    ).group_by(ExpenseCategory.id, ExpenseCategory.name).all()

    return ok({
        "period": {"from": start_d.isoformat(), "to": end_d.isoformat()},
        "revenue": str(revenue),
        "cost_of_goods_sold": str(cogs),
        "gross_profit": str(gross),
        "operating_expenses": str(expenses),
        "net_profit": str(net),
        "expense_breakdown": [
            {"category": r.name, "amount": str(r.amount)} for r in by_cat
        ],
    })


@bp.get("/products")
@require_role("ADMINISTRATOR")
def products_report():
    """Per-product sales performance in a date range — uses raw SQL columns, no properties."""
    try:
        start_dt, end_dt, start_d, end_d = _range_from_args()
    except ValueError as e:
        return error(str(e), 422, code="INVALID_DATE")

    qty_expr = func.coalesce(func.sum(SaleItem.quantity * SaleItem.conversion_factor), 0).label("qty_base")
    rev_expr = func.coalesce(func.sum(_line_revenue_expr()), 0).label("revenue")
    cost_expr = func.coalesce(func.sum(_line_cost_expr()), 0).label("cost")

    rows = db.session.query(
        Product.id,
        Product.name,
        Product.base_unit,
        qty_expr,
        rev_expr,
        cost_expr,
    ).join(SaleItem, SaleItem.product_id == Product.id) \
     .join(Sale, Sale.id == SaleItem.sale_id).filter(
        Sale.status == SaleStatus.COMPLETED,
        Sale.created_at >= start_dt,
        Sale.created_at < end_dt,
     ).group_by(Product.id, Product.name, Product.base_unit) \
      .order_by(desc("revenue")).all()

    return ok({
        "period": {"from": start_d.isoformat(), "to": end_d.isoformat()},
        "products": [
            {
                "product_id": r.id,
                "name": r.name,
                "base_unit": r.base_unit,
                "quantity_sold": str(r.qty_base),
                "revenue": str(r.revenue),
                "cost": str(r.cost),
                "gross_profit": str(Decimal(r.revenue) - Decimal(r.cost)),
            }
            for r in rows
        ],
    })


@bp.get("/best-sellers")
@require_role("ADMINISTRATOR")
def best_sellers():
    try:
        start_dt, end_dt, start_d, end_d = _range_from_args()
    except ValueError as e:
        return error(str(e), 422, code="INVALID_DATE")
    limit = request.args.get("limit", 10, type=int)
    limit = max(1, min(limit, 50))

    rows = db.session.query(
        Product.id,
        Product.name,
        func.coalesce(func.sum(SaleItem.quantity * SaleItem.conversion_factor), 0).label("qty"),
        func.coalesce(func.sum(_line_revenue_expr()), 0).label("revenue"),
    ).join(SaleItem, SaleItem.product_id == Product.id) \
     .join(Sale, Sale.id == SaleItem.sale_id).filter(
        Sale.status == SaleStatus.COMPLETED,
        Sale.created_at >= start_dt,
        Sale.created_at < end_dt,
     ).group_by(Product.id, Product.name) \
      .order_by(desc("qty")).limit(limit).all()

    return ok({
        "period": {"from": start_d.isoformat(), "to": end_d.isoformat()},
        "best_sellers": [
            {"product_id": r.id, "name": r.name, "quantity": str(r.qty), "revenue": str(r.revenue)}
            for r in rows
        ],
    })


@bp.get("/stock-valuation")
@require_role("ADMINISTRATOR")
def stock_valuation():
    """Current stock value at cost and retail — computed in Python, no properties in SQL."""
    rows = db.session.query(
        Product.id,
        Product.name,
        Product.base_unit,
        Product.current_stock,
        Product.average_cost,
        Product.selling_price,
        Product.minimum_stock,
    ).filter(Product.is_active.is_(True)).order_by(Product.name.asc()).all()

    total_cost = Decimal("0.00")
    total_retail = Decimal("0.00")
    items = []
    for p in rows:
        cost_val = (Decimal(p.current_stock) * Decimal(p.average_cost)).quantize(Decimal("0.01"))
        retail_val = (Decimal(p.current_stock) * Decimal(p.selling_price)).quantize(Decimal("0.01"))
        total_cost += cost_val
        total_retail += retail_val
        is_low = (
            Decimal(p.minimum_stock) > 0
            and Decimal(p.current_stock) <= Decimal(p.minimum_stock)
        )
        items.append({
            "product_id": p.id,
            "name": p.name,
            "base_unit": p.base_unit,
            "current_stock": str(p.current_stock),
            "average_cost": str(p.average_cost),
            "selling_price": str(p.selling_price),
            "cost_value": str(cost_val),
            "retail_value": str(retail_val),
            "is_low_stock": is_low,
        })

    return ok({
        "total_cost_value": str(total_cost),
        "total_retail_value": str(total_retail),
        "potential_margin": str(total_retail - total_cost),
        "items": items,
    })


@bp.get("/customer-debts")
@require_role("ADMINISTRATOR")
def customer_debts():
    customers = db.session.query(Customer).filter(
        Customer.outstanding_balance > 0
    ).order_by(desc(Customer.outstanding_balance)).all()

    total = db.session.query(func.coalesce(func.sum(Customer.outstanding_balance), 0)).scalar() or Decimal("0.00")

    return ok({
        "total_outstanding": str(total),
        "customer_count": len(customers),
        "customers": [c.to_dict() for c in customers],
    })


@bp.get("/supplier-balances")
@require_role("ADMINISTRATOR")
def supplier_balances():
    rows = db.session.query(
        Supplier.id,
        Supplier.name,
        func.coalesce(func.sum(Purchase.total_cost - Purchase.amount_paid), 0).label("owed"),
        func.coalesce(func.count(Purchase.id), 0).label("count"),
    ).join(Purchase, Purchase.supplier_id == Supplier.id).filter(
        Purchase.status == PurchaseStatus.RECEIVED,
        Purchase.total_cost > Purchase.amount_paid,
    ).group_by(Supplier.id, Supplier.name).all()

    total = sum((Decimal(r.owed or 0) for r in rows), Decimal("0.00"))

    return ok({
        "total_owed": str(total),
        "suppliers": [
            {"supplier_id": r.id, "name": r.name, "owed": str(r.owed), "purchase_count": int(r.count)}
            for r in rows
        ],
    })
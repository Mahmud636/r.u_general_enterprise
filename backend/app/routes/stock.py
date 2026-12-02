# backend/app/routes/stock.py
from decimal import Decimal

from flask import Blueprint, request, g
from marshmallow import ValidationError
from sqlalchemy import or_, desc

from app.extensions import db
from app.models.product import Product
from app.models.stock_movement import StockMovement, MovementType
from app.schemas.stock_schema import StockAdjustmentSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action
from app.utils.inventory import record_movement, lock_product

bp = Blueprint("stock", __name__, url_prefix="/api/stock")


@bp.get("/movements")
@require_login
def list_movements():
    page, per_page = get_pagination_args(default_per_page=50)
    product_id = request.args.get("product_id", type=int)
    movement_type = request.args.get("movement_type", "").strip().upper()
    reference_type = request.args.get("reference_type", "").strip().upper()
    reference_id = request.args.get("reference_id", type=int)

    query = StockMovement.query
    if product_id:
        query = query.filter(StockMovement.product_id == product_id)
    if movement_type:
        try:
            query = query.filter(StockMovement.movement_type == MovementType(movement_type))
        except ValueError:
            return error(f"Invalid movement_type '{movement_type}'.", 422, code="INVALID_TYPE")
    if reference_type:
        query = query.filter(StockMovement.reference_type == reference_type)
    if reference_id:
        query = query.filter(StockMovement.reference_id == reference_id)

    query = query.order_by(desc(StockMovement.created_at))
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([m.to_dict() for m in items], page, per_page, total)


@bp.get("/overview")
@require_login
def stock_overview():
    q = request.args.get("q", "").strip()
    status = request.args.get("status", "").strip().lower()  # low|out|in

    query = Product.query.filter(Product.is_active.is_(True))
    if q:
        query = query.filter(Product.name.ilike(f"%{q}%"))
    if status == "low":
        query = query.filter(Product.minimum_stock > 0, Product.current_stock <= Product.minimum_stock)
    elif status == "out":
        query = query.filter(Product.current_stock <= 0)
    elif status == "in":
        query = query.filter(Product.current_stock > 0)

    products = query.order_by(Product.name.asc()).all()
    return ok({
        "items": [
            {
                "product_id": p.id,
                "name": p.name,
                "category": p.category.name if p.category else None,
                "base_unit": p.base_unit,
                "current_stock": str(p.current_stock),
                "minimum_stock": str(p.minimum_stock),
                "average_cost": str(p.average_cost),
                "stock_value": str(Decimal(p.current_stock) * Decimal(p.average_cost)),
                "is_low_stock": p.is_low_stock,
                "is_out_of_stock": p.is_out_of_stock,
            }
            for p in products
        ],
        "total": len(products),
    })


@bp.post("/adjustments")
@require_role("ADMINISTRATOR")
def create_adjustment():
    try:
        data = StockAdjustmentSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    mt = data["movement_type"]
    qty = Decimal(data["quantity"])

    # IN vs OUT: DAMAGE/EXPIRY are always OUT. ADJUSTMENT_IN is positive,
    # ADJUSTMENT_OUT is negative.
    if mt in ("DAMAGE_OUT", "EXPIRY_OUT", "ADJUSTMENT_OUT"):
        signed_qty = -qty
    else:  # ADJUSTMENT_IN
        signed_qty = qty

    try:
        product = lock_product(data["product_id"])
        if not product:
            raise ValueError("Product not found.")

        record_movement(
            product=product,
            movement_type=MovementType(mt),
            quantity_change=signed_qty,
            reference_type="ADJUSTMENT",
            notes=data["notes"],
            created_by_id=g.current_user.id,
        )
        log_action(g.current_user.id, f"STOCK_{mt}", "Product", product.id,
                   {"quantity": str(qty), "notes": data["notes"]})
        db.session.commit()
    except ValueError as e:
        db.session.rollback()
        return error(str(e), 422, code="ADJUSTMENT_FAILED")

    return created(
        {"movement": "recorded", "product_id": product.id,
         "new_stock": str(product.current_stock)},
        message="Stock adjusted.",
    )
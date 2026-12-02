# backend/app/utils/inventory.py
"""
Central engine for all stock movements.

EVERY change to Product.current_stock MUST go through `record_movement`.
This guarantees:
  - Immutable audit trail (stock_movements row created for each change)
  - Weighted-average cost update (PURCHASE_IN only)
  - Atomic: caller wraps in a single DB transaction
"""
from decimal import Decimal
from datetime import datetime, timezone

from sqlalchemy import select

from app.extensions import db
from app.models.product import Product
from app.models.stock_movement import StockMovement, MovementType


def record_movement(
    product: Product,
    movement_type: MovementType,
    quantity_change: Decimal,
    *,
    unit_cost: Decimal | None = None,
    reference_type: str | None = None,
    reference_id: int | None = None,
    notes: str | None = None,
    created_by_id: int | None = None,
) -> StockMovement:
    """
    Apply a stock change to a product and record the movement.

    Must be called inside a transaction — caller is responsible for commit/rollback.

    Args:
        product: The Product object (already locked with SELECT FOR UPDATE if concurrent).
        movement_type: A MovementType enum value.
        quantity_change: Signed Decimal. Positive = stock increase, negative = decrease.
        unit_cost: Cost per base unit at time of movement. Used for weighted average on PURCHASE_IN.
        reference_type / reference_id: Links back to the originating purchase, sale, etc.
    """
    if quantity_change == 0:
        raise ValueError("quantity_change cannot be zero — no movement to record.")

    current = Decimal(product.current_stock)
    new_stock = current + Decimal(quantity_change)

    if new_stock < 0:
        raise ValueError(
            f"Insufficient stock for '{product.name}'. "
            f"Current: {current}, attempted change: {quantity_change}, "
            f"result would be: {new_stock}."
        )

    # Weighted-average cost update — only for PURCHASE_IN
    if movement_type == MovementType.PURCHASE_IN and unit_cost is not None:
        old_value = current * Decimal(product.average_cost)
        new_value = Decimal(quantity_change) * Decimal(unit_cost)
        new_total_qty = current + Decimal(quantity_change)
        if new_total_qty > 0:
            product.average_cost = (old_value + new_value) / new_total_qty

    product.current_stock = new_stock

    movement = StockMovement(
        product_id=product.id,
        movement_type=movement_type,
        quantity_change=quantity_change,
        stock_after=new_stock,
        unit_cost=unit_cost,
        reference_type=reference_type,
        reference_id=reference_id,
        notes=notes,
        created_by_id=created_by_id,
    )
    db.session.add(movement)
    return movement


def lock_product(product_id: int) -> Product | None:
    """SELECT ... FOR UPDATE — prevents concurrent stock races."""
    stmt = select(Product).where(Product.id == product_id).with_for_update()
    return db.session.execute(stmt).scalar_one_or_none()
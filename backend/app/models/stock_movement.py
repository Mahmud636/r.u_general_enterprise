# backend/app/models/stock_movement.py
import enum
from decimal import Decimal
from sqlalchemy import (
    String, Text, Integer, Numeric, ForeignKey, Enum as SAEnum, Index,
)
from app.models.base import BaseModel
from app.extensions import db


class MovementType(str, enum.Enum):
    PURCHASE_IN = "PURCHASE_IN"
    SALE_OUT = "SALE_OUT"
    CUSTOMER_RETURN_IN = "CUSTOMER_RETURN_IN"
    DAMAGE_OUT = "DAMAGE_OUT"
    EXPIRY_OUT = "EXPIRY_OUT"
    ADJUSTMENT_IN = "ADJUSTMENT_IN"
    ADJUSTMENT_OUT = "ADJUSTMENT_OUT"
    PURCHASE_RETURN_OUT = "PURCHASE_RETURN_OUT"


class StockMovement(BaseModel):
    """
    Immutable ledger of every stock change. Once created, records are NEVER
    edited or deleted — a correction is a new movement.
    """
    __tablename__ = "stock_movements"

    product_id = db.Column(
        Integer, ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )
    movement_type = db.Column(
        SAEnum(MovementType, name="movement_type"),
        nullable=False,
        index=True,
    )

    # Signed quantity change in base units (positive = in, negative = out)
    quantity_change = db.Column(Numeric(14, 3), nullable=False)

    # Stock after this movement (for quick historical lookup)
    stock_after = db.Column(Numeric(14, 3), nullable=False)

    # Cost per base unit at the time of the movement (for COGS / valuation)
    unit_cost = db.Column(Numeric(14, 4), nullable=True)

    # Reference to the transaction that caused this movement
    # e.g. "PURCHASE" + id 5, "SALE" + id 12
    reference_type = db.Column(String(50), nullable=True)
    reference_id = db.Column(Integer, nullable=True)

    notes = db.Column(Text, nullable=True)

    created_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    product = db.relationship("Product")

    __table_args__ = (
        Index("ix_stock_movements_product_created", "product_id", "created_at"),
        Index("ix_stock_movements_reference", "reference_type", "reference_id"),
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "movement_type": self.movement_type.value if isinstance(self.movement_type, MovementType) else self.movement_type,
            "quantity_change": str(self.quantity_change),
            "stock_after": str(self.stock_after),
            "unit_cost": str(self.unit_cost) if self.unit_cost is not None else None,
            "reference_type": self.reference_type,
            "reference_id": self.reference_id,
            "notes": self.notes,
            "created_by_id": self.created_by_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<StockMovement {self.movement_type} {self.quantity_change}>"
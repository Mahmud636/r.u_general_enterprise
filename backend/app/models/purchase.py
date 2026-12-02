# backend/app/models/purchase.py
import enum
from decimal import Decimal
from sqlalchemy import (
    String, Text, Integer, Numeric, ForeignKey, Enum as SAEnum, DateTime, Index,
)
from app.models.base import BaseModel
from app.extensions import db


class PurchaseStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    ORDERED = "ORDERED"
    PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED"
    RECEIVED = "RECEIVED"
    CANCELLED = "CANCELLED"


class Purchase(BaseModel):
    __tablename__ = "purchases"

    reference = db.Column(String(50), unique=True, nullable=False, index=True)

    supplier_id = db.Column(
        Integer,
        ForeignKey("suppliers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    status = db.Column(
        SAEnum(PurchaseStatus, name="purchase_status"),
        nullable=False,
        default=PurchaseStatus.DRAFT,
        index=True,
    )

    total_cost = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    amount_paid = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))

    notes = db.Column(Text, nullable=True)

    received_at = db.Column(DateTime(timezone=True), nullable=True)
    created_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    received_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    supplier = db.relationship("Supplier", back_populates="purchases")
    items = db.relationship(
        "PurchaseItem",
        back_populates="purchase",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    __table_args__ = (
        Index("ix_purchases_supplier_status", "supplier_id", "status"),
        Index("ix_purchases_created_at", "created_at"),
    )

    @property
    def balance_due(self) -> Decimal:
        return Decimal(self.total_cost) - Decimal(self.amount_paid)

    def to_dict(self, include_items: bool = True) -> dict:
        data = {
            "id": self.id,
            "reference": self.reference,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "status": self.status.value if isinstance(self.status, PurchaseStatus) else self.status,
            "total_cost": str(self.total_cost),
            "amount_paid": str(self.amount_paid),
            "balance_due": str(self.balance_due),
            "notes": self.notes,
            "received_at": self.received_at.isoformat() if self.received_at else None,
            "created_by_id": self.created_by_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_items:
            data["items"] = [i.to_dict() for i in self.items]
        return data

    def __repr__(self) -> str:
        return f"<Purchase {self.reference} ({self.status})>"


class PurchaseItem(BaseModel):
    __tablename__ = "purchase_items"

    purchase_id = db.Column(
        Integer, ForeignKey("purchases.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    product_id = db.Column(
        Integer, ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )

    unit_name = db.Column(String(50), nullable=False)
    quantity = db.Column(Numeric(14, 3), nullable=False)
    conversion_factor = db.Column(Numeric(14, 3), nullable=False)
    unit_cost = db.Column(Numeric(14, 4), nullable=False)
    line_total = db.Column(Numeric(14, 2), nullable=False)

    purchase = db.relationship("Purchase", back_populates="items")
    product = db.relationship("Product")

    @property
    def base_quantity(self) -> Decimal:
        """Total base units for this line, quantized to 3 decimals."""
        return (
            Decimal(self.quantity) * Decimal(self.conversion_factor)
        ).quantize(Decimal("0.001"))

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "unit_name": self.unit_name,
            "quantity": str(self.quantity),
            "conversion_factor": str(self.conversion_factor),
            "base_quantity": str(self.base_quantity),
            "unit_cost": str(self.unit_cost),
            "line_total": str(self.line_total),
        }

    def __repr__(self) -> str:
        return f"<PurchaseItem {self.product_id} x{self.quantity} {self.unit_name}>"
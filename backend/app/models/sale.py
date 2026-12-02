# backend/app/models/sale.py
import enum
from decimal import Decimal
from sqlalchemy import (
    String, Text, Integer, Numeric, ForeignKey, Enum as SAEnum, DateTime, Index,
)
from app.models.base import BaseModel
from app.extensions import db


class SaleStatus(str, enum.Enum):
    COMPLETED = "COMPLETED"
    REVERSED = "REVERSED"
    PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED"


class Sale(BaseModel):
    __tablename__ = "sales"

    reference = db.Column(String(50), unique=True, nullable=False, index=True)

    customer_id = db.Column(
        Integer,
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    cashier_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    status = db.Column(
        SAEnum(SaleStatus, name="sale_status"),
        nullable=False,
        default=SaleStatus.COMPLETED,
        index=True,
    )

    subtotal = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    discount = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    total = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))

    # Total COGS at time of sale (sum of cost_at_sale × quantity)
    total_cost = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))

    notes = db.Column(Text, nullable=True)
    reversed_at = db.Column(DateTime(timezone=True), nullable=True)
    reversed_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    customer = db.relationship("Customer", back_populates="sales")
    cashier = db.relationship("User", foreign_keys=[cashier_id])
    items = db.relationship(
        "SaleItem",
        back_populates="sale",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    payments = db.relationship(
        "Payment",
        back_populates="sale",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    __table_args__ = (
        Index("ix_sales_customer_created", "customer_id", "created_at"),
        Index("ix_sales_created_at", "created_at"),
    )

    @property
    def gross_profit(self) -> Decimal:
        return Decimal(self.total) - Decimal(self.total_cost)

    @property
    def amount_paid(self) -> Decimal:
        return sum(
            (Decimal(p.amount) for p in self.payments if p.is_confirmed),
            Decimal("0.00"),
        )

    def to_dict(self, include_items: bool = True) -> dict:
        data = {
            "id": self.id,
            "reference": self.reference,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "cashier_id": self.cashier_id,
            "status": self.status.value if isinstance(self.status, SaleStatus) else self.status,
            "subtotal": str(self.subtotal),
            "discount": str(self.discount),
            "total": str(self.total),
            "total_cost": str(self.total_cost),
            "gross_profit": str(self.gross_profit),
            "amount_paid": str(self.amount_paid),
            "notes": self.notes,
            "reversed_at": self.reversed_at.isoformat() if self.reversed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_items:
            data["items"] = [i.to_dict() for i in self.items]
            data["payments"] = [p.to_dict() for p in self.payments]
        return data

    def __repr__(self) -> str:
        return f"<Sale {self.reference} ({self.status})>"


class SaleItem(BaseModel):
    __tablename__ = "sale_items"

    sale_id = db.Column(
        Integer, ForeignKey("sales.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    product_id = db.Column(
        Integer, ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )

    # What unit was sold (base or bulk)
    unit_name = db.Column(String(50), nullable=False)

    # Quantity sold in that unit
    quantity = db.Column(Numeric(14, 3), nullable=False)

    # 1 unit of this = conversion_factor base units
    conversion_factor = db.Column(Numeric(14, 3), nullable=False)

    # Selling price per unit at time of sale
    unit_price = db.Column(Numeric(14, 2), nullable=False)

    # Snapshot of the product's average_cost at time of sale — CRITICAL for COGS
    cost_at_sale = db.Column(Numeric(14, 4), nullable=False)

    # Total revenue from this line
    line_total = db.Column(Numeric(14, 2), nullable=False)

    sale = db.relationship("Sale", back_populates="items")
    product = db.relationship("Product")

    @property
    def base_quantity(self) -> Decimal:
        return (
            Decimal(self.quantity) * Decimal(self.conversion_factor)
        ).quantize(Decimal("0.001"))

    @property
    def line_cost(self) -> Decimal:
        """Total COGS for this line."""
        return (self.base_quantity * Decimal(self.cost_at_sale)).quantize(Decimal("0.01"))

    @property
    def line_profit(self) -> Decimal:
        return Decimal(self.line_total) - self.line_cost

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "unit_name": self.unit_name,
            "quantity": str(self.quantity),
            "conversion_factor": str(self.conversion_factor),
            "base_quantity": str(self.base_quantity),
            "unit_price": str(self.unit_price),
            "cost_at_sale": str(self.cost_at_sale),
            "line_total": str(self.line_total),
            "line_cost": str(self.line_cost),
            "line_profit": str(self.line_profit),
        }

    def __repr__(self) -> str:
        return f"<SaleItem {self.product_id} x{self.quantity} {self.unit_name}>"
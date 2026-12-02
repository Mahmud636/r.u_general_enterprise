# backend/app/models/payment.py
import enum
from decimal import Decimal
from sqlalchemy import (
    String, Integer, Numeric, ForeignKey, Enum as SAEnum, DateTime, Text,
)
from app.models.base import BaseModel
from app.extensions import db


class PaymentMethod(str, enum.Enum):
    CASH = "CASH"
    BANK_TRANSFER = "BANK_TRANSFER"
    POS_CARD = "POS_CARD"
    CREDIT = "CREDIT"  # amount owed — not actual cash received


class Payment(BaseModel):
    __tablename__ = "payments"

    sale_id = db.Column(
        Integer, ForeignKey("sales.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    amount = db.Column(Numeric(14, 2), nullable=False)
    method = db.Column(
        SAEnum(PaymentMethod, name="payment_method"),
        nullable=False,
        default=PaymentMethod.CASH,
    )

    # Whether this payment has been confirmed/received
    is_confirmed = db.Column(db.Boolean, nullable=False, default=True)

    reference = db.Column(String(100), nullable=True, index=True)
    notes = db.Column(Text, nullable=True)

    received_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    sale = db.relationship("Sale", back_populates="payments")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "sale_id": self.sale_id,
            "amount": str(self.amount),
            "method": self.method.value if isinstance(self.method, PaymentMethod) else self.method,
            "is_confirmed": self.is_confirmed,
            "reference": self.reference,
            "notes": self.notes,
            "received_by_id": self.received_by_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<Payment {self.method} {self.amount}>"
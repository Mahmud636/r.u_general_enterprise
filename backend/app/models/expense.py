# backend/app/models/expense.py
import enum
from decimal import Decimal
from sqlalchemy import (
    String, Text, Integer, Numeric, ForeignKey, Enum as SAEnum, DateTime, Index,
)
from app.models.base import BaseModel
from app.extensions import db


class PaymentMethod(str, enum.Enum):
    CASH = "CASH"
    BANK_TRANSFER = "BANK_TRANSFER"
    POS_CARD = "POS_CARD"
    CHEQUE = "CHEQUE"
    OTHER = "OTHER"


class ExpenseCategory(BaseModel):
    __tablename__ = "expense_categories"

    name = db.Column(String(120), unique=True, nullable=False, index=True)
    description = db.Column(Text, nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)

    expenses = db.relationship("Expense", back_populates="category", lazy="dynamic")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<ExpenseCategory {self.name}>"


class Expense(BaseModel):
    __tablename__ = "expenses"

    category_id = db.Column(
        Integer, ForeignKey("expense_categories.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )
    amount = db.Column(Numeric(14, 2), nullable=False)
    description = db.Column(Text, nullable=False)
    expense_date = db.Column(DateTime(timezone=True), nullable=False, index=True)
    payment_method = db.Column(
        SAEnum(PaymentMethod, name="expense_payment_method"),
        nullable=False,
        default=PaymentMethod.CASH,
    )
    reference = db.Column(String(100), nullable=True, index=True)
    notes = db.Column(Text, nullable=True)

    recorded_by_id = db.Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    category = db.relationship("ExpenseCategory", back_populates="expenses")
    recorded_by = db.relationship("User")

    __table_args__ = (
        Index("ix_expenses_category_date", "category_id", "expense_date"),
        Index("ix_expenses_created_at", "created_at"),
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "amount": str(self.amount),
            "description": self.description,
            "expense_date": self.expense_date.isoformat() if self.expense_date else None,
            "payment_method": self.payment_method.value if isinstance(self.payment_method, PaymentMethod) else self.payment_method,
            "reference": self.reference,
            "notes": self.notes,
            "recorded_by_id": self.recorded_by_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f"<Expense {self.amount} ({self.category.name if self.category else '?'})>"
# backend/app/models/customer.py
from decimal import Decimal
from sqlalchemy import String, Boolean, Text, Numeric
from app.models.base import BaseModel
from app.extensions import db


class Customer(BaseModel):
    __tablename__ = "customers"

    name = db.Column(String(200), nullable=False, index=True)
    phone = db.Column(String(30), nullable=True, index=True)
    email = db.Column(String(255), nullable=True)
    address = db.Column(Text, nullable=True)

    # Credit management
    credit_limit = db.Column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )
    outstanding_balance = db.Column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )

    notes = db.Column(Text, nullable=True)
    is_active = db.Column(Boolean, nullable=False, default=True, index=True)

    # Link to sales
    sales = db.relationship("Sale", back_populates="customer", lazy="dynamic")

    @property
    def is_walk_in(self) -> bool:
        return self.name == "Walk-in Customer"

    @property
    def credit_available(self) -> Decimal:
        return Decimal(self.credit_limit) - Decimal(self.outstanding_balance)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "credit_limit": str(self.credit_limit),
            "outstanding_balance": str(self.outstanding_balance),
            "credit_available": str(self.credit_available),
            "notes": self.notes,
            "is_active": self.is_active,
            "is_walk_in": self.is_walk_in,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<Customer {self.name}>"
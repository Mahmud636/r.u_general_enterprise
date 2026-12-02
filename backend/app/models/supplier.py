# backend/app/models/supplier.py
from sqlalchemy import String, Boolean, Text
from app.models.base import BaseModel
from app.extensions import db


class Supplier(BaseModel):
    __tablename__ = "suppliers"

    name = db.Column(String(200), nullable=False, index=True)
    contact_person = db.Column(String(150), nullable=True)
    phone = db.Column(String(30), nullable=True, index=True)
    email = db.Column(String(255), nullable=True)
    address = db.Column(Text, nullable=True)
    notes = db.Column(Text, nullable=True)
    is_active = db.Column(Boolean, nullable=False, default=True, index=True)

    purchases = db.relationship("Purchase", back_populates="supplier", lazy="dynamic")

    def to_dict(self) -> dict:
        # Local import to avoid circular dependency at module load time
        from app.models.purchase import Purchase, PurchaseStatus

        purchase_count = 0
        if self.id:
            purchase_count = self.purchases.filter(
                Purchase.status != PurchaseStatus.CANCELLED
            ).count()

        return {
            "id": self.id,
            "name": self.name,
            "contact_person": self.contact_person,
            "phone": self.phone,
            "email": self.email,
            "address": self.address,
            "notes": self.notes,
            "is_active": self.is_active,
            "purchase_count": purchase_count,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<Supplier {self.name}>"
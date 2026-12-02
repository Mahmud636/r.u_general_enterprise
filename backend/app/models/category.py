# backend/app/models/category.py
from sqlalchemy import String, Boolean, Text
from app.models.base import BaseModel
from app.extensions import db


class Category(BaseModel):
    __tablename__ = "categories"

    name = db.Column(String(120), unique=True, nullable=False, index=True)
    description = db.Column(Text, nullable=True)
    is_active = db.Column(Boolean, nullable=False, default=True, index=True)

    # Relationship: one category has many products
    products = db.relationship(
        "Product",
        back_populates="category",
        lazy="dynamic",
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "is_active": self.is_active,
            "product_count": self.products.filter_by(is_active=True).count(),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<Category {self.name}>"
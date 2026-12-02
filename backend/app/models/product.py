# backend/app/models/product.py
from decimal import Decimal
from sqlalchemy import (
    String, Boolean, Text, Integer, Numeric, ForeignKey, UniqueConstraint, Index
)
from app.models.base import BaseModel
from app.extensions import db


class Product(BaseModel):
    """
    A retail product. Stock is ALWAYS tracked in the product's base_unit
    (e.g., "sachet" for Maggi). Bulk units (carton, bag, pack) are defined
    in ProductUnit with a conversion_factor to the base unit.
    """
    __tablename__ = "products"

    name = db.Column(String(200), nullable=False, index=True)
    sku = db.Column(String(60), unique=True, nullable=True, index=True)
    barcode = db.Column(String(60), unique=True, nullable=True, index=True)
    description = db.Column(Text, nullable=True)

    category_id = db.Column(
        Integer, ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False, index=True,
    )

    # Money: NUMERIC(14,2) → max ₦999,999,999,999.99
    purchase_cost = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    selling_price = db.Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))

    # Base unit — the smallest sellable unit. Stock is tracked in this unit.
    base_unit = db.Column(String(30), nullable=False, default="piece")

    # Stock — tracked in base_unit. NUMERIC(14,3) allows fractional for weight-based items.
    current_stock = db.Column(Numeric(14, 3), nullable=False, default=Decimal("0.000"))
    minimum_stock = db.Column(Numeric(14, 3), nullable=False, default=Decimal("0.000"))
    # Weighted-average cost per base unit. Updated when a purchase is received.
    # NUMERIC(14,4) gives extra precision for calculated averages.
    average_cost = db.Column(
        Numeric(14, 4), nullable=False, default=Decimal("0.0000")
    )

    image_path = db.Column(String(255), nullable=True)
    is_active = db.Column(Boolean, nullable=False, default=True, index=True)

    # Relationships
    category = db.relationship("Category", back_populates="products")
    units = db.relationship(
        "ProductUnit",
        back_populates="product",
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by="ProductUnit.conversion_factor",
    )

    __table_args__ = (
        Index("ix_products_category_active", "category_id", "is_active"),
    )

    @property
    def is_low_stock(self) -> bool:
        return (
            self.minimum_stock > 0
            and Decimal(self.current_stock) <= Decimal(self.minimum_stock)
        )

    @property
    def is_out_of_stock(self) -> bool:
        return Decimal(self.current_stock) <= Decimal("0")

    def to_dict(self, include_units: bool = True) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "sku": self.sku,
            "barcode": self.barcode,
            "description": self.description,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "purchase_cost": str(self.purchase_cost),
            "selling_price": str(self.selling_price),
            "base_unit": self.base_unit,
            "current_stock": str(self.current_stock),
            "minimum_stock": str(self.minimum_stock),
            "average_cost": str(self.average_cost),
            "image_url": f"/api/products/images/{self.image_path}" if self.image_path else None,
            "is_active": self.is_active,
            "is_low_stock": self.is_low_stock,
            "is_out_of_stock": self.is_out_of_stock,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_units:
            data["units"] = [u.to_dict() for u in self.units]
        return data

    def __repr__(self) -> str:
        return f"<Product {self.name} ({self.base_unit})>"


class ProductUnit(BaseModel):
    """
    An alternative unit for a product (e.g., "carton" for Maggi, "bag" for sugar).
    `conversion_factor` is how many base units one of this unit contains.

    Example: 1 carton = 100 sachets → conversion_factor = 100.
    Stock is never stored in this unit; it's always converted to base_unit.
    """
    __tablename__ = "product_units"

    product_id = db.Column(
        Integer, ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    unit_name = db.Column(String(50), nullable=False)
    conversion_factor = db.Column(Numeric(14, 3), nullable=False)

    product = db.relationship("Product", back_populates="units")

    __table_args__ = (
        UniqueConstraint("product_id", "unit_name", name="uq_product_unit_name"),
        db.CheckConstraint("conversion_factor > 0", name="ck_product_unit_conversion_positive"),
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "unit_name": self.unit_name,
            "conversion_factor": str(self.conversion_factor),
        }

    def __repr__(self) -> str:
        return f"<ProductUnit {self.unit_name} = {self.conversion_factor} base>"
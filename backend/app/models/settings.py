# backend/app/models/settings.py
from decimal import Decimal
from sqlalchemy import String, Boolean, Numeric, Text
from app.models.base import BaseModel
from app.extensions import db


class BusinessSettings(BaseModel):
    """Singleton row (id=1) holding all business-wide configuration."""
    __tablename__ = "business_settings"

    # Shop identity
    shop_name = db.Column(String(200), nullable=False, default="R.U General Enterprise")
    address = db.Column(Text, nullable=True)
    phone = db.Column(String(30), nullable=True)
    email = db.Column(String(255), nullable=True)
    logo_path = db.Column(String(255), nullable=True)

    # Receipt
    receipt_footer = db.Column(Text, nullable=True, default="Thank you for your business!")
    receipt_prefix = db.Column(String(20), nullable=False, default="SL")

    # Tax (configurable, disabled by default)
    tax_enabled = db.Column(Boolean, nullable=False, default=False)
    tax_name = db.Column(String(50), nullable=False, default="VAT")
    tax_rate = db.Column(Numeric(5, 2), nullable=False, default=Decimal("0.00"))

    # Low stock alerts
    low_stock_alerts_enabled = db.Column(Boolean, nullable=False, default=True)

    def to_dict(self) -> dict:
        return {
            "shop_name": self.shop_name,
            "address": self.address,
            "phone": self.phone,
            "email": self.email,
            "logo_url": f"/api/settings/logo/{self.logo_path}" if self.logo_path else None,
            "receipt_footer": self.receipt_footer,
            "receipt_prefix": self.receipt_prefix,
            "tax_enabled": self.tax_enabled,
            "tax_name": self.tax_name,
            "tax_rate": str(self.tax_rate),
            "low_stock_alerts_enabled": self.low_stock_alerts_enabled,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    @classmethod
    def get_singleton(cls):
        """Always returns the one config row (creates with defaults if missing)."""
        instance = cls.query.get(1)
        if not instance:
            instance = cls(id=1)
            db.session.add(instance)
            db.session.commit()
        return instance

    def __repr__(self) -> str:
        return f"<BusinessSettings {self.shop_name}>"
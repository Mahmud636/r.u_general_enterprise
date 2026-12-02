# backend/app/models/audit.py
from sqlalchemy import String, Integer, ForeignKey, Text, JSON
from app.models.base import BaseModel
from app.extensions import db


class AuditLog(BaseModel):
    __tablename__ = "audit_logs"

    user_id = db.Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = db.Column(String(80), nullable=False, index=True)
    entity_type = db.Column(String(80), nullable=True)
    entity_id = db.Column(Integer, nullable=True)
    changes = db.Column(JSON, nullable=True)
    ip_address = db.Column(String(45), nullable=True)
    user_agent = db.Column(Text, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "changes": self.changes,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
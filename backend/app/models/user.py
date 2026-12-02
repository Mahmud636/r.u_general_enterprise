# backend/app/models/user.py
import enum
from sqlalchemy import String, Boolean, DateTime, Enum as SAEnum
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError

from app.models.base import BaseModel
from app.extensions import db


class Role(str, enum.Enum):
    ADMINISTRATOR = "ADMINISTRATOR"
    SALESPERSON = "SALESPERSON"


_ph = PasswordHasher()


class User(BaseModel):
    __tablename__ = "users"

    username = db.Column(String(80), unique=True, nullable=False, index=True)
    email = db.Column(String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(String(255), nullable=False)

    full_name = db.Column(String(150), nullable=True)
    phone = db.Column(String(30), nullable=True)
    avatar_path = db.Column(String(255), nullable=True)

    role = db.Column(SAEnum(Role, name="user_role"), nullable=False, default=Role.SALESPERSON)
    is_active = db.Column(Boolean, nullable=False, default=True)

    last_login_at = db.Column(DateTime(timezone=True), nullable=True)
    failed_login_count = db.Column(db.Integer, default=0, nullable=False)
    locked_until = db.Column(DateTime(timezone=True), nullable=True)

    def set_password(self, raw):
        self.password_hash = _ph.hash(raw)

    def check_password(self, raw):
        try:
            return _ph.verify(self.password_hash, raw)
        except (VerifyMismatchError, VerificationError, InvalidHashError):
            return False

    def needs_rehash(self):
        return _ph.check_needs_rehash(self.password_hash)

    def to_dict(self, include_sensitive=False):
        data = {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "phone": self.phone,
            "avatar_url": f"/api/auth/avatars/{self.avatar_path}" if self.avatar_path else None,
            "role": self.role.value if isinstance(self.role, Role) else self.role,
            "is_active": self.is_active,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_sensitive:
            data["failed_login_count"] = self.failed_login_count
            data["locked_until"] = self.locked_until.isoformat() if self.locked_until else None
        return data

    def __repr__(self):
        return f"<User {self.username} ({self.role})>"
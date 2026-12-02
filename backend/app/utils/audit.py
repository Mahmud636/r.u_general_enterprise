# backend/app/utils/audit.py
from datetime import date, datetime
from decimal import Decimal
from enum import Enum

from flask import request
from app.extensions import db
from app.models.audit import AuditLog


def _json_safe(value):
    """Recursively convert non-JSON-safe types (Decimal, datetime, Enum, etc.)
    into JSON-friendly representations so `log_action` never breaks a commit."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, dict):
        return {str(k): _json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_json_safe(v) for v in value]
    # Fallback — stringify anything else (unlikely but safe)
    return str(value)


def log_action(user_id, action, entity_type=None, entity_id=None, changes=None):
    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        changes=_json_safe(changes) if changes is not None else None,
        ip_address=request.remote_addr if request else None,
        user_agent=request.headers.get("User-Agent") if request else None,
    )
    db.session.add(entry)
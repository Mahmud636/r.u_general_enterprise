# backend/app/routes/health.py
from flask import Blueprint
from sqlalchemy import text
from app.extensions import db
from app.utils.responses import ok

bp = Blueprint("health", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    try:
        db.session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return ok({"status": "ok", "database": "connected" if db_ok else "unreachable"})
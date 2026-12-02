# backend/app/middleware/auth_guard.py
from functools import wraps
from flask import g
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity

from app.extensions import db
from app.models.user import User, Role
from app.utils.responses import error


def current_user():
    """Load the current user from the JWT subject (user id).
    Uses SQLAlchemy 2.x session.get() to avoid the legacy Query.get() warning.
    """
    uid = get_jwt_identity()
    if uid is None:
        return None
    try:
        uid_int = int(uid)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, uid_int)


def require_role(*roles):
    """Requires a valid JWT and enforces that the user has one of the given roles.
    Always re-checks the DB so deactivated users are immediately locked out.
    """
    allowed = {r.value if isinstance(r, Role) else r for r in roles}

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = current_user()
            if not user:
                return error("Authentication required.", 401, code="UNAUTHENTICATED")
            if not user.is_active:
                return error("Account is deactivated.", 403, code="ACCOUNT_INACTIVE")
            role_value = user.role.value if isinstance(user.role, Role) else user.role
            if role_value not in allowed:
                return error("You do not have permission to perform this action.", 403, code="FORBIDDEN")
            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def require_login(fn):
    """Requires any valid, active user (either role)."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = current_user()
        if not user:
            return error("Authentication required.", 401, code="UNAUTHENTICATED")
        if not user.is_active:
            return error("Account is deactivated.", 403, code="ACCOUNT_INACTIVE")
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper
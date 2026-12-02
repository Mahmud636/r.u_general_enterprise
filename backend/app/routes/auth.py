# backend/app/routes/auth.py
import os
import uuid
from datetime import datetime, timezone, timedelta

from flask import Blueprint, request, current_app, send_from_directory, jsonify, g
from flask_jwt_extended import (
    create_access_token, create_refresh_token, set_access_cookies,
    set_refresh_cookies, unset_jwt_cookies, jwt_required, get_jwt_identity,
)
from marshmallow import ValidationError
from sqlalchemy import or_
from werkzeug.utils import secure_filename
from PIL import Image

from app.extensions import db, limiter
from app.models.user import User
from app.schemas.auth_schema import (
    LoginSchema, UpdateProfileSchema, ChangePasswordSchema,
)
from app.middleware.auth_guard import require_login
from app.utils.responses import ok, error
from app.utils.audit import log_action

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

MAX_FAILED_ATTEMPTS = 5
LOCK_MINUTES = 15


def _issue_tokens(user, response):
    additional_claims = {"role": user.role.value if hasattr(user.role, "value") else user.role}
    access = create_access_token(identity=str(user.id), additional_claims=additional_claims)
    refresh = create_refresh_token(identity=str(user.id), additional_claims=additional_claims)
    set_access_cookies(response, access)
    set_refresh_cookies(response, refresh)
    return response


@bp.post("/login")
@limiter.limit("5 per 15 minutes", methods=["POST"])
def login():
    payload = request.get_json(silent=True) or {}
    try:
        data = LoginSchema().load(payload)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    user = User.query.filter(
        or_(User.username == data["username"], User.email == data["username"])
    ).first()

    generic_fail = "Invalid username or password."

    if not user:
        return error(generic_fail, 401, code="INVALID_CREDENTIALS")
    if not user.is_active:
        return error("Account is deactivated. Contact the administrator.", 403, code="ACCOUNT_INACTIVE")

    now = datetime.now(timezone.utc)
    if user.locked_until and user.locked_until > now:
        remaining = int((user.locked_until - now).total_seconds() / 60) + 1
        return error(f"Account temporarily locked. Try again in {remaining} minute(s).", 429, code="LOCKED")

    if not user.check_password(data["password"]):
        user.failed_login_count = (user.failed_login_count or 0) + 1
        if user.failed_login_count >= MAX_FAILED_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=LOCK_MINUTES)
            user.failed_login_count = 0
        db.session.commit()
        return error(generic_fail, 401, code="INVALID_CREDENTIALS")

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = now
    log_action(user.id, "LOGIN", "User", user.id, {"username": user.username})
    db.session.commit()

    resp = jsonify({"success": True, "data": user.to_dict(), "message": "Logged in."})
    _issue_tokens(user, resp)
    return resp, 200


@bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    uid = get_jwt_identity()
    user = db.session.get(User, int(uid))
    if not user or not user.is_active:
        return error("Session no longer valid.", 401, code="UNAUTHENTICATED")
    additional_claims = {"role": user.role.value if hasattr(user.role, "value") else user.role}
    access = create_access_token(identity=str(user.id), additional_claims=additional_claims)
    resp = jsonify({"success": True, "data": user.to_dict()})
    set_access_cookies(resp, access)
    return resp, 200


@bp.post("/logout")
@jwt_required(verify_type=False)
def logout():
    uid = get_jwt_identity()
    if uid:
        log_action(int(uid), "LOGOUT")
        db.session.commit()
    resp = jsonify({"success": True, "message": "Logged out."})
    unset_jwt_cookies(resp)
    return resp, 200


@bp.get("/me")
@require_login
def me():
    return ok(g.current_user.to_dict())


@bp.put("/profile")
@require_login
def update_profile():
    user = g.current_user
    payload = request.get_json(silent=True) or {}
    try:
        data = UpdateProfileSchema().load(payload, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    changes = {}
    if "username" in data and data["username"] != user.username:
        if User.query.filter(User.username == data["username"], User.id != user.id).first():
            return error("Username already taken.", 409, code="USERNAME_TAKEN")
        changes["username"] = {"from": user.username, "to": data["username"]}
        user.username = data["username"]

    if "email" in data and data["email"] != user.email:
        if User.query.filter(User.email == data["email"], User.id != user.id).first():
            return error("Email already in use.", 409, code="EMAIL_TAKEN")
        changes["email"] = {"from": user.email, "to": data["email"]}
        user.email = data["email"]

    if "full_name" in data:
        changes["full_name"] = {"from": user.full_name, "to": data["full_name"]}
        user.full_name = data["full_name"]

    if "phone" in data:
        changes["phone"] = {"from": user.phone, "to": data["phone"]}
        user.phone = data["phone"]

    if changes:
        log_action(user.id, "PROFILE_UPDATE", "User", user.id, changes)
    db.session.commit()
    return ok(user.to_dict(), message="Profile updated.")


@bp.put("/password")
@require_login
def change_password():
    user = g.current_user
    try:
        data = ChangePasswordSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if not user.check_password(data["current_password"]):
        return error("Current password is incorrect.", 401, code="INVALID_PASSWORD")
    if data["current_password"] == data["new_password"]:
        return error("New password must be different from the current password.", 400, code="SAME_PASSWORD")

    user.set_password(data["new_password"])
    log_action(user.id, "PASSWORD_CHANGE", "User", user.id)
    db.session.commit()
    return ok(message="Password changed successfully.")


@bp.post("/avatar")
@require_login
def upload_avatar():
    user = g.current_user
    if "avatar" not in request.files:
        return error("No file uploaded.", 400, code="NO_FILE")
    file = request.files["avatar"]
    if not file.filename:
        return error("Empty filename.", 400, code="NO_FILE")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in current_app.config["ALLOWED_AVATAR_EXTENSIONS"]:
        return error("Only JPG, PNG, or WebP allowed.", 400, code="BAD_EXTENSION")

    file.stream.seek(0, os.SEEK_END)
    size = file.stream.tell()
    file.stream.seek(0)
    max_bytes = current_app.config["MAX_AVATAR_SIZE_MB"] * 1024 * 1024
    if size > max_bytes:
        return error(f"Image exceeds {current_app.config['MAX_AVATAR_SIZE_MB']} MB.", 400, code="FILE_TOO_LARGE")

    try:
        img = Image.open(file.stream)
        img.verify()
        file.stream.seek(0)
        img = Image.open(file.stream).convert("RGB")
        img.thumbnail((400, 400))
    except Exception:
        return error("Uploaded file is not a valid image.", 400, code="BAD_IMAGE")

    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", current_app.config["UPLOAD_FOLDER"])
    )
    os.makedirs(upload_dir, exist_ok=True)

    if user.avatar_path:
        old_path = os.path.join(upload_dir, user.avatar_path)
        if os.path.isfile(old_path):
            try:
                os.remove(old_path)
            except OSError:
                pass

    filename = f"user_{user.id}_{uuid.uuid4().hex[:8]}.jpg"
    safe_name = secure_filename(filename)
    out_path = os.path.join(upload_dir, safe_name)
    img.save(out_path, format="JPEG", quality=85, optimize=True)

    user.avatar_path = safe_name
    log_action(user.id, "AVATAR_UPDATE", "User", user.id, {"filename": safe_name})
    db.session.commit()
    return ok(user.to_dict(), message="Avatar updated.")


@bp.get("/avatars/<path:filename>")
def serve_avatar(filename):
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", current_app.config["UPLOAD_FOLDER"])
    )
    return send_from_directory(upload_dir, filename)
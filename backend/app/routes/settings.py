# backend/app/routes/settings.py
import os
import uuid
from flask import Blueprint, request, g, current_app, send_from_directory
from marshmallow import ValidationError
from werkzeug.utils import secure_filename
from PIL import Image

from app.extensions import db
from app.models.settings import BusinessSettings
from app.schemas.settings_schema import SettingsUpdateSchema
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, error
from app.utils.audit import log_action

bp = Blueprint("settings", __name__, url_prefix="/api/settings")

ALLOWED_LOGO_EXT = {"jpg", "jpeg", "png", "webp", "svg"}
MAX_LOGO_MB = 2


@bp.get("")
@require_login
def get_settings():
    """Any logged-in user can read settings (needed for receipts, etc.)."""
    settings = BusinessSettings.get_singleton()
    return ok(settings.to_dict())


@bp.put("")
@require_role("ADMINISTRATOR")
def update_settings():
    settings = BusinessSettings.get_singleton()

    try:
        data = SettingsUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    for field in (
        "shop_name", "address", "phone", "email",
        "receipt_footer", "receipt_prefix",
        "tax_enabled", "tax_name", "tax_rate",
        "low_stock_alerts_enabled",
    ):
        if field in data:
            setattr(settings, field, data[field])

    log_action(g.current_user.id, "SETTINGS_UPDATE", "BusinessSettings", settings.id, data)
    db.session.commit()
    return ok(settings.to_dict(), message="Settings updated.")


@bp.post("/logo")
@require_role("ADMINISTRATOR")
def upload_logo():
    settings = BusinessSettings.get_singleton()

    if "logo" not in request.files:
        return error("No file uploaded.", 400, code="NO_FILE")
    f = request.files["logo"]
    if not f.filename:
        return error("Empty filename.", 400, code="NO_FILE")

    ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
    if ext not in ALLOWED_LOGO_EXT:
        return error("Only JPG, PNG, WebP, or SVG allowed.", 400, code="BAD_EXTENSION")

    # SVG is a special case — skip Pillow validation
    if ext != "svg":
        f.stream.seek(0, os.SEEK_END)
        size = f.stream.tell()
        f.stream.seek(0)
        if size > MAX_LOGO_MB * 1024 * 1024:
            return error(f"Logo exceeds {MAX_LOGO_MB} MB.", 400, code="FILE_TOO_LARGE")

        try:
            img = Image.open(f.stream)
            img.verify()
            f.stream.seek(0)
            img = Image.open(f.stream).convert("RGB")
            img.thumbnail((400, 400))
        except Exception:
            return error("Not a valid image.", 400, code="BAD_IMAGE")

    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "branding")
    )
    os.makedirs(upload_dir, exist_ok=True)

    # Delete old logo
    if settings.logo_path:
        old = os.path.join(upload_dir, settings.logo_path)
        if os.path.isfile(old):
            try:
                os.remove(old)
            except OSError:
                pass

    fname = secure_filename(f"logo_{uuid.uuid4().hex[:8]}.{ext}")

    if ext == "svg":
        f.stream.seek(0)
        f.save(os.path.join(upload_dir, fname))
    else:
        img.save(os.path.join(upload_dir, fname), format="PNG", optimize=True)

    settings.logo_path = fname
    log_action(g.current_user.id, "SETTINGS_LOGO", "BusinessSettings", settings.id)
    db.session.commit()
    return ok(settings.to_dict(), message="Logo uploaded.")


@bp.delete("/logo")
@require_role("ADMINISTRATOR")
def delete_logo():
    settings = BusinessSettings.get_singleton()
    if settings.logo_path:
        upload_dir = os.path.abspath(
            os.path.join(current_app.root_path, "..", "uploads", "branding")
        )
        path = os.path.join(upload_dir, settings.logo_path)
        if os.path.isfile(path):
            try:
                os.remove(path)
            except OSError:
                pass
        settings.logo_path = None
        log_action(g.current_user.id, "SETTINGS_LOGO_DELETE", "BusinessSettings", settings.id)
        db.session.commit()
    return ok(settings.to_dict(), message="Logo removed.")


@bp.get("/logo/<path:filename>")
def serve_logo(filename):
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "branding")
    )
    return send_from_directory(upload_dir, filename)
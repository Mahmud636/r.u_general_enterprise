# backend/app/routes/products.py
import os
import uuid
from decimal import Decimal

from flask import Blueprint, request, g, current_app, send_from_directory
from marshmallow import ValidationError
from sqlalchemy import or_
from werkzeug.utils import secure_filename
from PIL import Image

from app.extensions import db
from app.models.product import Product, ProductUnit
from app.models.category import Category
from app.schemas.product_schema import (
    ProductCreateSchema, ProductUpdateSchema, ProductUnitSchema,
)
from app.middleware.auth_guard import require_login, require_role
from app.utils.responses import ok, created, error, paginated
from app.utils.pagination import get_pagination_args
from app.utils.audit import log_action

bp = Blueprint("products", __name__, url_prefix="/api/products")

ALLOWED_IMG_EXT = {"jpg", "jpeg", "png", "webp"}
MAX_IMG_MB = 2


def _validate_sku_barcode(sku, barcode, exclude_id=None):
    if sku:
        q = Product.query.filter(Product.sku == sku)
        if exclude_id:
            q = q.filter(Product.id != exclude_id)
        if q.first():
            return error("A product with this SKU already exists.", 409, code="DUPLICATE_SKU")
    if barcode:
        q = Product.query.filter(Product.barcode == barcode)
        if exclude_id:
            q = q.filter(Product.id != exclude_id)
        if q.first():
            return error("A product with this barcode already exists.", 409, code="DUPLICATE_BARCODE")
    return None


@bp.get("")
@require_login
def list_products():
    page, per_page = get_pagination_args()
    q = request.args.get("q", "").strip()
    category_id = request.args.get("category_id", type=int)
    stock = request.args.get("stock", "").strip().lower()
    active_only = request.args.get("active_only", "true").lower() == "true"

    query = Product.query
    if active_only:
        query = query.filter(Product.is_active.is_(True))
    if category_id:
        query = query.filter(Product.category_id == category_id)
    if q:
        like = f"%{q}%"
        query = query.filter(
            or_(Product.name.ilike(like), Product.sku.ilike(like), Product.barcode.ilike(like))
        )
    if stock == "low":
        query = query.filter(
            Product.minimum_stock > 0,
            Product.current_stock <= Product.minimum_stock,
        )
    elif stock == "out":
        query = query.filter(Product.current_stock <= 0)
    elif stock == "in":
        query = query.filter(Product.current_stock > 0)

    query = query.order_by(Product.name.asc())
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return paginated([p.to_dict() for p in items], page, per_page, total)


@bp.get("/<int:product_id>")
@require_login
def get_product(product_id):
    p = db.session.get(Product, product_id)
    if not p:
        return error("Product not found.", 404, code="NOT_FOUND")
    return ok(p.to_dict())


@bp.post("")
@require_role("ADMINISTRATOR")
def create_product():
    try:
        data = ProductCreateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    cat = db.session.get(Category, data["category_id"])
    if not cat or not cat.is_active:
        return error("Category not found or inactive.", 422, code="INVALID_CATEGORY")

    dup = _validate_sku_barcode(data.get("sku"), data.get("barcode"))
    if dup:
        return dup

    units_data = data.get("units") or []
    seen = set()
    base = data["base_unit"].strip().lower()
    for u in units_data:
        uname = u["unit_name"].strip()
        if uname.lower() == base:
            return error(
                f"Unit '{uname}' cannot be same as the base unit '{data['base_unit']}'.",
                422, code="UNIT_DUPLICATE_BASE",
            )
        if uname.lower() in seen:
            return error(f"Duplicate unit name: {uname}.", 422, code="UNIT_DUPLICATE")
        seen.add(uname.lower())

    product = Product(
        name=data["name"].strip(),
        sku=data.get("sku"),
        barcode=data.get("barcode"),
        description=data.get("description"),
        category_id=data["category_id"],
        purchase_cost=data["purchase_cost"],
        selling_price=data["selling_price"],
        base_unit=data["base_unit"].strip(),
        minimum_stock=data.get("minimum_stock") or Decimal("0.000"),
        current_stock=Decimal("0.000"),
    )
    db.session.add(product)
    db.session.flush()

    for u in units_data:
        product.units.append(ProductUnit(
            unit_name=u["unit_name"].strip(),
            conversion_factor=u["conversion_factor"],
        ))

    log_action(g.current_user.id, "PRODUCT_CREATE", "Product", product.id, {"name": product.name})
    db.session.commit()
    return created(product.to_dict(), message="Product created.")


@bp.put("/<int:product_id>")
@require_role("ADMINISTRATOR")
def update_product(product_id):
    p = db.session.get(Product, product_id)
    if not p:
        return error("Product not found.", 404, code="NOT_FOUND")

    try:
        data = ProductUpdateSchema().load(request.get_json(silent=True) or {}, partial=True)
    except ValidationError as e:
        return error("Invalid input.", 422, details=e.messages)

    if "category_id" in data:
        cat = db.session.get(Category, data["category_id"])
        if not cat or not cat.is_active:
            return error("Category not found or inactive.", 422, code="INVALID_CATEGORY")
        p.category_id = data["category_id"]

    dup = _validate_sku_barcode(data.get("sku"), data.get("barcode"), exclude_id=p.id)
    if dup:
        return dup

    for field in ("name", "sku", "barcode", "description", "purchase_cost",
                  "selling_price", "base_unit", "minimum_stock", "is_active"):
        if field in data:
            setattr(p, field, data[field])

    if "units" in data:
        units_data = data["units"] or []
        seen = set()
        base = (data.get("base_unit") or p.base_unit).strip().lower()
        for u in units_data:
            uname = u["unit_name"].strip()
            if uname.lower() == base:
                return error(
                    f"Unit '{uname}' cannot be same as base unit.",
                    422, code="UNIT_DUPLICATE_BASE",
                )
            if uname.lower() in seen:
                return error(f"Duplicate unit name: {uname}.", 422, code="UNIT_DUPLICATE")
            seen.add(uname.lower())
        ProductUnit.query.filter_by(product_id=p.id).delete()
        for u in units_data:
            db.session.add(ProductUnit(
                product_id=p.id,
                unit_name=u["unit_name"].strip(),
                conversion_factor=u["conversion_factor"],
            ))

    log_action(g.current_user.id, "PRODUCT_UPDATE", "Product", p.id, data)
    db.session.commit()
    return ok(p.to_dict(), message="Product updated.")


@bp.delete("/<int:product_id>")
@require_role("ADMINISTRATOR")
def deactivate_product(product_id):
    p = db.session.get(Product, product_id)
    if not p:
        return error("Product not found.", 404, code="NOT_FOUND")
    p.is_active = False
    log_action(g.current_user.id, "PRODUCT_DEACTIVATE", "Product", p.id)
    db.session.commit()
    return ok(message="Product deactivated.")


@bp.post("/<int:product_id>/image")
@require_role("ADMINISTRATOR")
def upload_image(product_id):
    p = db.session.get(Product, product_id)
    if not p:
        return error("Product not found.", 404, code="NOT_FOUND")

    if "image" not in request.files:
        return error("No file uploaded.", 400, code="NO_FILE")
    f = request.files["image"]
    if not f.filename:
        return error("Empty filename.", 400, code="NO_FILE")

    ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
    if ext not in ALLOWED_IMG_EXT:
        return error("Only JPG, PNG, or WebP allowed.", 400, code="BAD_EXTENSION")

    f.stream.seek(0, os.SEEK_END)
    size = f.stream.tell()
    f.stream.seek(0)
    if size > MAX_IMG_MB * 1024 * 1024:
        return error(f"Image exceeds {MAX_IMG_MB} MB.", 400, code="FILE_TOO_LARGE")

    try:
        img = Image.open(f.stream)
        img.verify()
        f.stream.seek(0)
        img = Image.open(f.stream).convert("RGB")
        img.thumbnail((600, 600))
    except Exception:
        return error("Not a valid image.", 400, code="BAD_IMAGE")

    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "products")
    )
    os.makedirs(upload_dir, exist_ok=True)

    if p.image_path:
        old = os.path.join(upload_dir, p.image_path)
        if os.path.isfile(old):
            try:
                os.remove(old)
            except OSError:
                pass

    fname = secure_filename(f"product_{p.id}_{uuid.uuid4().hex[:8]}.jpg")
    img.save(os.path.join(upload_dir, fname), format="JPEG", quality=85, optimize=True)
    p.image_path = fname
    log_action(g.current_user.id, "PRODUCT_IMAGE", "Product", p.id, {"filename": fname})
    db.session.commit()
    return ok(p.to_dict(), message="Image uploaded.")


@bp.get("/images/<path:filename>")
def serve_image(filename):
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "products")
    )
    return send_from_directory(upload_dir, filename)
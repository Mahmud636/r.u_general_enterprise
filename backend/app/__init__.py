# backend/app/__init__.py
import os
from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from app.config import get_config
from app.extensions import db, migrate, jwt, limiter, cors


def create_app(config_name=None):
    app = Flask(__name__)
    app.config.from_object(get_config(config_name))

    upload_dir = os.path.abspath(
        os.path.join(app.root_path, "..", app.config["UPLOAD_FOLDER"])
    )
    os.makedirs(upload_dir, exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)

    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "X-CSRF-TOKEN", "X-CSRF-REFRESH-TOKEN"],
    )

    from app import models  # noqa: F401

    from app.routes.health import bp as health_bp
    from app.routes.auth import bp as auth_bp
    from app.routes.categories import bp as categories_bp
    from app.routes.products import bp as products_bp
    from app.routes.suppliers import bp as suppliers_bp
    from app.routes.purchases import bp as purchases_bp
    from app.routes.stock import bp as stock_bp
    from app.routes.customers import bp as customers_bp
    from app.routes.sales import bp as sales_bp
    from app.routes.expenses import bp as expenses_bp
    from app.routes.expense_categories import bp as expense_categories_bp
    from app.routes.analytics import bp as analytics_bp
    from app.routes.settings import bp as settings_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(categories_bp)
    app.register_blueprint(products_bp)
    app.register_blueprint(suppliers_bp)
    app.register_blueprint(purchases_bp)
    app.register_blueprint(stock_bp)
    app.register_blueprint(customers_bp)
    app.register_blueprint(sales_bp)
    app.register_blueprint(expenses_bp)
    app.register_blueprint(expense_categories_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(settings_bp)

    @app.after_request
    def _security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "no-referrer")
        resp.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=()")
        return resp

    @jwt.unauthorized_loader
    def _unauth(reason):
        return jsonify({"success": False, "error": {"message": "Authentication required.", "code": "UNAUTHENTICATED"}}), 401

    @jwt.invalid_token_loader
    def _invalid(reason):
        return jsonify({"success": False, "error": {"message": "Invalid token.", "code": "INVALID_TOKEN"}}), 401

    @jwt.expired_token_loader
    def _expired(jwt_header, jwt_payload):
        return jsonify({"success": False, "error": {"message": "Session expired.", "code": "TOKEN_EXPIRED"}}), 401

    @app.errorhandler(Exception)
    def _handle(e):
        if isinstance(e, HTTPException):
            return jsonify({"success": False, "error": {"message": e.description, "code": e.name}}), e.code
        app.logger.exception("Unhandled error")
        try:
            db.session.rollback()
        except Exception:
            pass
        return jsonify({"success": False, "error": {"message": "Internal server error.", "code": "INTERNAL"}}), 500

    return app
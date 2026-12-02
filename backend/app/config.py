# backend/app/config.py
import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Base configuration. All values come from environment variables."""

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-fallback-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-fallback-change-me")

    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
    }

    # JWT
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", "15"))
    )
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        days=int(os.getenv("JWT_REFRESH_TOKEN_EXPIRES_DAYS", "7"))
    )
    JWT_TOKEN_LOCATION = ["cookies"]
    JWT_COOKIE_SECURE = os.getenv("FLASK_ENV") == "production"
    JWT_COOKIE_SAMESITE = "Lax"
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_ACCESS_COOKIE_PATH = "/"
    JWT_REFRESH_COOKIE_PATH = "/api/auth/refresh"
    JWT_CSRF_IN_COOKIES = True
    JWT_ACCESS_CSRF_HEADER_NAME = "X-CSRF-TOKEN"
    JWT_REFRESH_CSRF_HEADER_NAME = "X-CSRF-REFRESH-TOKEN"

    # CORS
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

    # Uploads
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", "uploads/avatars")
    MAX_AVATAR_SIZE_MB = int(os.getenv("MAX_AVATAR_SIZE_MB", "2"))
    ALLOWED_AVATAR_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}


class DevelopmentConfig(Config):
    DEBUG = True
    SQLALCHEMY_ECHO = False


class ProductionConfig(Config):
    DEBUG = False


class TestingConfig(Config):
    """Tests MUST NOT touch the main database.
    If TEST_DATABASE_URL is missing we deliberately use a clearly-wrong
    URI that will fail loudly rather than silently hitting the main DB.
    """
    TESTING = True
    DEBUG = True
    RATELIMIT_ENABLED = False
    JWT_COOKIE_SECURE = False

    _test_url = os.getenv("TEST_DATABASE_URL")
    if not _test_url:
        raise RuntimeError(
            "TEST_DATABASE_URL is not set in environment. "
            "Tests must NEVER run against the main database. "
            "Set TEST_DATABASE_URL in your .env file, e.g.:\n"
            "  TEST_DATABASE_URL=postgresql+psycopg://postgres:PASSWORD@localhost:5432/ru_general_enterprise_test\n"
        )
    SQLALCHEMY_DATABASE_URI = _test_url


def get_config(name=None):
    name = (name or os.getenv("FLASK_ENV", "development")).lower()
    return {
        "development": DevelopmentConfig,
        "production": ProductionConfig,
        "testing": TestingConfig,
    }.get(name, DevelopmentConfig)
# backend/app/utils/pagination.py
from flask import request


def get_pagination_args(default_per_page: int = 20, max_per_page: int = 100):
    """Read `page` and `per_page` from query string, clamped for safety."""
    try:
        page = max(1, int(request.args.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        per_page = int(request.args.get("per_page", default_per_page))
    except (TypeError, ValueError):
        per_page = default_per_page
    per_page = max(1, min(per_page, max_per_page))
    return page, per_page
# backend/app/utils/responses.py
from flask import jsonify


def ok(data=None, message=None, status=200):
    payload = {"success": True, "data": data}
    if message:
        payload["message"] = message
    return jsonify(payload), status


def created(data=None, message=None):
    return ok(data=data, message=message, status=201)


def error(message, status=400, code=None, details=None):
    payload = {"success": False, "error": {"message": message}}
    if code:
        payload["error"]["code"] = code
    if details is not None:
        payload["error"]["details"] = details
    return jsonify(payload), status


def paginated(items, page, per_page, total):
    return ok(
        data={
            "items": items,
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": (total + per_page - 1) // per_page,
            },
        }
    )
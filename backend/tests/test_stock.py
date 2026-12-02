# backend/tests/test_stock.py
import re
import pytest
from decimal import Decimal

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.category import Category
from app.models.product import Product
from app.models.stock_movement import StockMovement


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="stk_admin", email="stk_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="stk_sales", email="stk_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])

        cat = Category(name="Stock Test Cat")
        _db.session.add(cat)
        _db.session.commit()

        p = Product(
            name="Stock Prod", sku="STK-1",
            category_id=cat.id,
            purchase_cost=Decimal("100.00"),
            selling_price=Decimal("150.00"),
            base_unit="piece",
            current_stock=Decimal("100.000"),
            minimum_stock=Decimal("10.000"),
            average_cost=Decimal("100.0000"),
        )
        _db.session.add(p)
        _db.session.commit()

        yield app

        _db.session.remove()
        _db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def _extract_csrf(resp):
    for h in resp.headers.getlist("Set-Cookie"):
        m = re.search(r"csrf_access_token=([^;]+)", h)
        if m:
            return m.group(1)
    return None


def _login(client, u, p):
    r = client.post("/api/auth/login", json={"username": u, "password": p})
    return _extract_csrf(r)


def _auth(csrf):
    return {"X-CSRF-TOKEN": csrf} if csrf else {}


def _pid(app):
    with app.app_context():
        return Product.query.filter_by(sku="STK-1").first().id


def test_stock_overview(client, app):
    _login(client, "stk_admin", "adminpass123")
    r = client.get("/api/stock/overview")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert d["total"] >= 1
    items = [i for i in d["items"] if i["product_id"] == _pid(app)]
    assert len(items) == 1
    assert items[0]["current_stock"] == "100.000"


def test_damage_adjustment_reduces_stock(client, app):
    csrf = _login(client, "stk_admin", "adminpass123")
    pid = _pid(app)

    r = client.post("/api/stock/adjustments", json={
        "product_id": pid,
        "movement_type": "DAMAGE_OUT",
        "quantity": "5.000",
        "notes": "Broken in transit",
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["new_stock"] == "95.000"


def test_expiry_adjustment(client, app):
    csrf = _login(client, "stk_admin", "adminpass123")
    pid = _pid(app)

    r = client.post("/api/stock/adjustments", json={
        "product_id": pid,
        "movement_type": "EXPIRY_OUT",
        "quantity": "10.000",
        "notes": "Past expiry date",
    }, headers=_auth(csrf))
    assert r.status_code == 201
    assert r.get_json()["data"]["new_stock"] == "85.000"


def test_adjustment_in_increases(client, app):
    csrf = _login(client, "stk_admin", "adminpass123")
    pid = _pid(app)

    r = client.post("/api/stock/adjustments", json={
        "product_id": pid,
        "movement_type": "ADJUSTMENT_IN",
        "quantity": "5.000",
        "notes": "Found stock in back",
    }, headers=_auth(csrf))
    assert r.status_code == 201
    assert r.get_json()["data"]["new_stock"] == "90.000"


def test_adjustment_out_insufficient_stock_rejected(client, app):
    """Cannot remove more stock than exists."""
    csrf = _login(client, "stk_admin", "adminpass123")
    pid = _pid(app)

    r = client.post("/api/stock/adjustments", json={
        "product_id": pid,
        "movement_type": "DAMAGE_OUT",
        "quantity": "99999.000",
        "notes": "Impossible",
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert r.get_json()["error"]["code"] == "ADJUSTMENT_FAILED"


def test_adjustment_salesperson_forbidden(client, app):
    csrf = _login(client, "stk_sales", "salespass123")
    pid = _pid(app)

    r = client.post("/api/stock/adjustments", json={
        "product_id": pid,
        "movement_type": "ADJUSTMENT_IN",
        "quantity": "1.000",
        "notes": "Should be blocked",
    }, headers=_auth(csrf))
    assert r.status_code == 403


def test_movement_history(client, app):
    _login(client, "stk_admin", "adminpass123")
    pid = _pid(app)
    r = client.get(f"/api/stock/movements?product_id={pid}")
    assert r.status_code == 200
    items = r.get_json()["data"]["items"]
    # At least the 3 adjustments we created
    assert len(items) >= 3
    types = {m["movement_type"] for m in items}
    assert "DAMAGE_OUT" in types
    assert "EXPIRY_OUT" in types
    assert "ADJUSTMENT_IN" in types
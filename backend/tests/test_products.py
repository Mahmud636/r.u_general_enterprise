# backend/tests/test_products.py
import re
import pytest

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.category import Category


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="prod_admin", email="prod_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="prod_sales", email="prod_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])
        cat = Category(name="TestCat", description="x")
        _db.session.add(cat)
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


def _get_category_id(app):
    with app.app_context():
        return Category.query.first().id


def test_create_product_basic(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "Maggi Cubes", "category_id": cid,
        "purchase_cost": "15000.00", "selling_price": "200.00",
        "base_unit": "sachet", "minimum_stock": "20.000",
        "units": [{"unit_name": "carton", "conversion_factor": "100.000"}],
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["name"] == "Maggi Cubes"
    assert len(d["units"]) == 1


def test_create_product_duplicate_sku(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    client.post("/api/products", json={
        "name": "P1", "sku": "SKU-UNIQ", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    r = client.post("/api/products", json={
        "name": "P2", "sku": "SKU-UNIQ", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "DUPLICATE_SKU"


def test_create_product_duplicate_barcode(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    client.post("/api/products", json={
        "name": "P3", "barcode": "1234567890123", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    r = client.post("/api/products", json={
        "name": "P4", "barcode": "1234567890123", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    assert r.status_code == 409


def test_create_product_unit_equals_base(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "P5", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
        "units": [{"unit_name": "piece", "conversion_factor": "1.000"}],
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert r.get_json()["error"]["code"] == "UNIT_DUPLICATE_BASE"


def test_create_product_duplicate_units(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "P6", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
        "units": [
            {"unit_name": "carton", "conversion_factor": "100.000"},
            {"unit_name": "carton", "conversion_factor": "50.000"},
        ],
    }, headers=_auth(csrf))
    assert r.status_code == 422


def test_create_product_salesperson_forbidden(client, app):
    csrf = _login(client, "prod_sales", "salespass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "No Auth", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    assert r.status_code == 403


def test_list_products_pagination(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    for i in range(5):
        client.post("/api/products", json={
            "name": f"List {i}", "category_id": cid,
            "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
        }, headers=_auth(csrf))
    r = client.get("/api/products?page=1&per_page=2")
    assert r.status_code == 200
    assert r.get_json()["data"]["pagination"]["per_page"] == 2


def test_list_products_search(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    client.post("/api/products", json={
        "name": "Super Unique Sugar Bag", "category_id": cid,
        "purchase_cost": "50000.00", "selling_price": "60000.00", "base_unit": "kg",
    }, headers=_auth(csrf))
    r = client.get("/api/products?q=Super%20Unique")
    assert r.status_code == 200
    names = [p["name"] for p in r.get_json()["data"]["items"]]
    assert "Super Unique Sugar Bag" in names


def test_update_product(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "To Update", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]
    r2 = client.put(f"/api/products/{pid}",
                    json={"selling_price": "20.00"}, headers=_auth(csrf))
    assert r2.status_code == 200
    assert r2.get_json()["data"]["selling_price"] == "20.00"


def test_deactivate_product(client, app):
    csrf = _login(client, "prod_admin", "adminpass123")
    cid = _get_category_id(app)
    r = client.post("/api/products", json={
        "name": "Deact", "category_id": cid,
        "purchase_cost": "10.00", "selling_price": "15.00", "base_unit": "piece",
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]
    r2 = client.delete(f"/api/products/{pid}", headers=_auth(csrf))
    assert r2.status_code == 200
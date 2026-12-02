# backend/tests/test_categories.py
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

        admin = User(username="cat_admin", email="cat_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="cat_sales", email="cat_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])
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


def test_create_category_admin(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    r = client.post("/api/categories", json={"name": "New Cat", "description": "test"},
                    headers=_auth(csrf))
    assert r.status_code == 201


def test_create_category_duplicate(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    client.post("/api/categories", json={"name": "Dup Cat"}, headers=_auth(csrf))
    r = client.post("/api/categories", json={"name": "Dup Cat"}, headers=_auth(csrf))
    assert r.status_code == 409


def test_create_category_salesperson_forbidden(client):
    csrf = _login(client, "cat_sales", "salespass123")
    r = client.post("/api/categories", json={"name": "No"}, headers=_auth(csrf))
    assert r.status_code == 403


def test_list_categories(client):
    _login(client, "cat_admin", "adminpass123")
    r = client.get("/api/categories")
    assert r.status_code == 200
    body = r.get_json()["data"]
    assert "items" in body and "pagination" in body


def test_get_category(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    r = client.post("/api/categories", json={"name": "Fetch Me"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.get(f"/api/categories/{cid}")
    assert r2.status_code == 200


def test_update_category(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    r = client.post("/api/categories", json={"name": "Old Name"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.put(f"/api/categories/{cid}", json={"name": "New Name"}, headers=_auth(csrf))
    assert r2.status_code == 200
    assert r2.get_json()["data"]["name"] == "New Name"


def test_deactivate_category(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    r = client.post("/api/categories", json={"name": "To Deactivate"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.delete(f"/api/categories/{cid}", headers=_auth(csrf))
    assert r2.status_code == 200


def test_deactivate_category_with_products_blocked(client):
    csrf = _login(client, "cat_admin", "adminpass123")
    cat = client.post("/api/categories", json={"name": "Cat With Products"}, headers=_auth(csrf)).get_json()["data"]
    prod = client.post("/api/products", json={
        "name": "Prod X", "category_id": cat["id"], "purchase_cost": "10.00",
        "selling_price": "15.00", "base_unit": "piece", "units": [],
    }, headers=_auth(csrf))
    assert prod.status_code == 201
    r = client.delete(f"/api/categories/{cat['id']}", headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "CATEGORY_IN_USE"
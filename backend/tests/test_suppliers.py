# backend/tests/test_suppliers.py
import re
import pytest

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="sup_admin", email="sup_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="sup_sales", email="sup_sales@t.com", role=Role.SALESPERSON)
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


def test_create_supplier_admin(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    r = client.post("/api/suppliers", json={
        "name": "Balogun Wholesale",
        "contact_person": "Ibrahim",
        "phone": "08012345678",
        "email": "ib@balogun.com",
        "address": "Balogun Market, Lagos",
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["name"] == "Balogun Wholesale"
    assert d["phone"] == "08012345678"


def test_create_supplier_duplicate(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    client.post("/api/suppliers", json={"name": "Dup Supplier"}, headers=_auth(csrf))
    r = client.post("/api/suppliers", json={"name": "Dup Supplier"}, headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "DUPLICATE_NAME"


def test_create_supplier_salesperson_forbidden(client):
    csrf = _login(client, "sup_sales", "salespass123")
    r = client.post("/api/suppliers", json={"name": "No"}, headers=_auth(csrf))
    assert r.status_code == 403


def test_list_suppliers(client):
    _login(client, "sup_admin", "adminpass123")
    r = client.get("/api/suppliers")
    assert r.status_code == 200
    body = r.get_json()["data"]
    assert "items" in body and "pagination" in body


def test_get_supplier(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    r = client.post("/api/suppliers", json={"name": "Get Me"}, headers=_auth(csrf))
    sid = r.get_json()["data"]["id"]
    r2 = client.get(f"/api/suppliers/{sid}")
    assert r2.status_code == 200
    assert r2.get_json()["data"]["name"] == "Get Me"


def test_update_supplier(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    r = client.post("/api/suppliers", json={"name": "Old Sup Name"}, headers=_auth(csrf))
    sid = r.get_json()["data"]["id"]
    r2 = client.put(f"/api/suppliers/{sid}",
                    json={"name": "New Sup Name", "phone": "0809"},
                    headers=_auth(csrf))
    assert r2.status_code == 200
    d = r2.get_json()["data"]
    assert d["name"] == "New Sup Name"
    assert d["phone"] == "0809"


def test_deactivate_supplier(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    r = client.post("/api/suppliers", json={"name": "Deact Sup"}, headers=_auth(csrf))
    sid = r.get_json()["data"]["id"]
    r2 = client.delete(f"/api/suppliers/{sid}", headers=_auth(csrf))
    assert r2.status_code == 200
    r3 = client.get(f"/api/suppliers/{sid}")
    assert r3.get_json()["data"]["is_active"] is False


def test_search_suppliers(client):
    csrf = _login(client, "sup_admin", "adminpass123")
    client.post("/api/suppliers", json={"name": "Unique Supplier ABC"}, headers=_auth(csrf))
    r = client.get("/api/suppliers?q=Unique%20Supplier")
    assert r.status_code == 200
    names = [s["name"] for s in r.get_json()["data"]["items"]]
    assert "Unique Supplier ABC" in names
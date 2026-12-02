# backend/tests/test_customers.py
import re
import pytest
from decimal import Decimal

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.customer import Customer


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="cus_admin", email="cus_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="cus_sales", email="cus_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])

        walkin = Customer(
            name="Walk-in Customer",
            credit_limit=Decimal("0.00"),
            outstanding_balance=Decimal("0.00"),
        )
        _db.session.add(walkin)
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


def test_create_customer_admin(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={
        "name": "Alice Buyer",
        "phone": "08012345678",
        "credit_limit": "10000.00",
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["name"] == "Alice Buyer"
    assert d["credit_limit"] == "10000.00"
    assert d["outstanding_balance"] == "0.00"


def test_create_customer_salesperson_can(client):
    """Any logged-in user can create a customer (needed during checkout)."""
    csrf = _login(client, "cus_sales", "salespass123")
    r = client.post("/api/customers", json={"name": "Fast Customer"}, headers=_auth(csrf))
    assert r.status_code == 201


def test_cannot_create_second_walkin(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "Walk-in Customer"}, headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "RESERVED_NAME"


def test_cannot_modify_walkin(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    with client.application.app_context():
        walkin = Customer.query.filter_by(name="Walk-in Customer").first()
        wid = walkin.id

    r = client.put(f"/api/customers/{wid}",
                   json={"phone": "08099999999"}, headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "RESERVED"


def test_list_customers(client):
    _login(client, "cus_admin", "adminpass123")
    r = client.get("/api/customers")
    assert r.status_code == 200
    body = r.get_json()["data"]
    assert "items" in body


def test_get_customer(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "Get Me Customer"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.get(f"/api/customers/{cid}")
    assert r2.status_code == 200
    assert r2.get_json()["data"]["name"] == "Get Me Customer"


def test_update_customer(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "Old Name"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.put(f"/api/customers/{cid}",
                    json={"name": "New Name", "phone": "08011112222"},
                    headers=_auth(csrf))
    assert r2.status_code == 200
    d = r2.get_json()["data"]
    assert d["name"] == "New Name"
    assert d["phone"] == "08011112222"


def test_update_customer_salesperson_forbidden(client):
    csrf_admin = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "Immutable"}, headers=_auth(csrf_admin))
    cid = r.get_json()["data"]["id"]

    csrf_sales = _login(client, "cus_sales", "salespass123")
    r2 = client.put(f"/api/customers/{cid}",
                    json={"name": "Hacked"}, headers=_auth(csrf_sales))
    assert r2.status_code == 403


def test_deactivate_customer(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "To Deactivate"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]
    r2 = client.delete(f"/api/customers/{cid}", headers=_auth(csrf))
    assert r2.status_code == 200
    r3 = client.get(f"/api/customers/{cid}")
    assert r3.get_json()["data"]["is_active"] is False


def test_debt_payment_endpoint(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={
        "name": "Debt Customer", "credit_limit": "50000.00",
    }, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]

    # Manually set a debt (simulating a credit sale)
    with client.application.app_context():
        c = Customer.query.get(cid)
        c.outstanding_balance = Decimal("5000.00")
        _db.session.commit()

    # Pay ₦2000
    r2 = client.post(f"/api/customers/{cid}/payments",
                     json={"amount": "2000.00", "method": "CASH"},
                     headers=_auth(csrf))
    assert r2.status_code == 200
    assert r2.get_json()["data"]["new_balance"] == "3000.00"


def test_debt_payment_cannot_exceed_balance(client):
    csrf = _login(client, "cus_admin", "adminpass123")
    r = client.post("/api/customers", json={"name": "Overpay Test"}, headers=_auth(csrf))
    cid = r.get_json()["data"]["id"]

    with client.application.app_context():
        c = Customer.query.get(cid)
        c.outstanding_balance = Decimal("100.00")
        _db.session.commit()

    r2 = client.post(f"/api/customers/{cid}/payments",
                     json={"amount": "500.00", "method": "CASH"},
                     headers=_auth(csrf))
    assert r2.status_code == 422
    assert r2.get_json()["error"]["code"] == "OVERPAYMENT"
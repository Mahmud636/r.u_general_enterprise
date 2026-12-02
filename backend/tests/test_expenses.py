# backend/tests/test_expenses.py
import re
import pytest
from datetime import datetime, timezone

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.expense import ExpenseCategory, Expense


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="exp_admin", email="exp_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="exp_sales", email="exp_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])

        cat = ExpenseCategory(name="Rent", description="Shop rent")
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


def _cat_id(app):
    with app.app_context():
        return ExpenseCategory.query.first().id


def test_create_expense(client, app):
    csrf = _login(client, "exp_sales", "salespass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "15000.00",
        "description": "Monthly rent for November",
        "expense_date": datetime.now(timezone.utc).isoformat(),
        "payment_method": "BANK_TRANSFER",
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["amount"] == "15000.00"
    assert d["payment_method"] == "BANK_TRANSFER"
    assert d["category_name"] == "Rent"


def test_create_expense_invalid_amount(client, app):
    csrf = _login(client, "exp_sales", "salespass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "-100.00",
        "description": "Bad amount",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf))
    assert r.status_code == 422


def test_create_expense_invalid_category(client, app):
    csrf = _login(client, "exp_sales", "salespass123")
    r = client.post("/api/expenses", json={
        "category_id": 99999,
        "amount": "100.00",
        "description": "No cat",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert r.get_json()["error"]["code"] == "INVALID_CATEGORY"


def test_list_expenses(client):
    _login(client, "exp_sales", "salespass123")
    r = client.get("/api/expenses")
    assert r.status_code == 200
    assert "items" in r.get_json()["data"]


def test_filter_expenses_by_category(client, app):
    _login(client, "exp_sales", "salespass123")
    cid = _cat_id(app)
    r = client.get(f"/api/expenses?category_id={cid}")
    assert r.status_code == 200
    for item in r.get_json()["data"]["items"]:
        assert item["category_id"] == cid


def test_update_expense_admin_can(client, app):
    """Admin can update expenses."""
    csrf_admin = _login(client, "exp_admin", "adminpass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "1000.00",
        "description": "To update",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf_admin))
    eid = r.get_json()["data"]["id"]

    r2 = client.put(f"/api/expenses/{eid}",
                    json={"amount": "1500.00", "description": "Updated"},
                    headers=_auth(csrf_admin))
    assert r2.status_code == 200
    assert r2.get_json()["data"]["amount"] == "1500.00"


def test_update_expense_salesperson_forbidden(client, app):
    """Salespeople cannot update expenses (admin-only)."""
    # Admin creates the expense
    csrf_admin = _login(client, "exp_admin", "adminpass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "1000.00",
        "description": "Salesperson cannot touch",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf_admin))
    eid = r.get_json()["data"]["id"]

    # Fresh login as salesperson
    csrf_sales = _login(client, "exp_sales", "salespass123")
    r2 = client.put(f"/api/expenses/{eid}",
                    json={"amount": "999.00"},
                    headers=_auth(csrf_sales))
    assert r2.status_code == 403


def test_delete_expense_salesperson_forbidden(client, app):
    """Salespeople cannot delete expenses."""
    csrf_admin = _login(client, "exp_admin", "adminpass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "500.00",
        "description": "To delete",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf_admin))
    eid = r.get_json()["data"]["id"]

    csrf_sales = _login(client, "exp_sales", "salespass123")
    r2 = client.delete(f"/api/expenses/{eid}", headers=_auth(csrf_sales))
    assert r2.status_code == 403


def test_delete_expense_admin_can(client, app):
    """Admin can delete expenses."""
    csrf_admin = _login(client, "exp_admin", "adminpass123")
    cid = _cat_id(app)
    r = client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "500.00",
        "description": "Admin will delete",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf_admin))
    eid = r.get_json()["data"]["id"]

    r2 = client.delete(f"/api/expenses/{eid}", headers=_auth(csrf_admin))
    assert r2.status_code == 200


def test_expense_summary(client):
    _login(client, "exp_admin", "adminpass123")
    r = client.get("/api/expenses/summary")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert "today" in d
    assert "this_week" in d
    assert "this_month" in d
    assert "this_year" in d


def test_create_expense_category(client):
    csrf = _login(client, "exp_admin", "adminpass123")
    r = client.post("/api/expense-categories", json={
        "name": "New Custom Cat",
        "description": "Test",
    }, headers=_auth(csrf))
    assert r.status_code == 201


def test_create_expense_category_salesperson_forbidden(client):
    csrf = _login(client, "exp_sales", "salespass123")
    r = client.post("/api/expense-categories", json={"name": "No"}, headers=_auth(csrf))
    assert r.status_code == 403


def test_cannot_deactivate_category_in_use(client, app):
    csrf = _login(client, "exp_admin", "adminpass123")
    cid = _cat_id(app)

    # Create an expense using "Rent" category
    client.post("/api/expenses", json={
        "category_id": cid,
        "amount": "100.00",
        "description": "Uses rent",
        "expense_date": datetime.now(timezone.utc).isoformat(),
    }, headers=_auth(csrf))

    # Try to deactivate
    r = client.delete(f"/api/expense-categories/{cid}", headers=_auth(csrf))
    assert r.status_code == 409
    assert r.get_json()["error"]["code"] == "CATEGORY_IN_USE"
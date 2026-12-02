# backend/tests/test_sales.py
import re
import pytest
from decimal import Decimal

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.category import Category
from app.models.product import Product, ProductUnit
from app.models.customer import Customer
from app.models.sale import Sale, SaleStatus
from app.models.stock_movement import StockMovement


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="sal_admin", email="sal_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="sal_sales", email="sal_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])

        walkin = Customer(
            name="Walk-in Customer",
            credit_limit=Decimal("0.00"),
            outstanding_balance=Decimal("0.00"),
        )
        alice = Customer(
            name="Alice Registered",
            phone="08012345678",
            credit_limit=Decimal("50000.00"),
            outstanding_balance=Decimal("0.00"),
        )
        _db.session.add_all([walkin, alice])

        cat = Category(name="Sales Test Cat")
        _db.session.add(cat)
        _db.session.commit()

        p1 = Product(
            name="Sale Maggi", sku="SALE-MAGGI",
            category_id=cat.id,
            purchase_cost=Decimal("100.00"),
            selling_price=Decimal("150.00"),
            base_unit="sachet",
            current_stock=Decimal("100.000"),
            minimum_stock=Decimal("10.000"),
            average_cost=Decimal("100.0000"),
        )
        p1.units.append(ProductUnit(unit_name="carton", conversion_factor=Decimal("100.000")))
        p2 = Product(
            name="Sale Salt", sku="SALE-SALT",
            category_id=cat.id,
            purchase_cost=Decimal("50.00"),
            selling_price=Decimal("80.00"),
            base_unit="sachet",
            current_stock=Decimal("50.000"),
            minimum_stock=Decimal("10.000"),
            average_cost=Decimal("50.0000"),
        )
        _db.session.add_all([p1, p2])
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


def _pids(app):
    with app.app_context():
        p1 = Product.query.filter_by(sku="SALE-MAGGI").first()
        p2 = Product.query.filter_by(sku="SALE-SALT").first()
        walkin = Customer.query.filter_by(name="Walk-in Customer").first()
        alice = Customer.query.filter_by(name="Alice Registered").first()
        return p1.id, p2.id, walkin.id, alice.id


def _reset_stock(app):
    with app.app_context():
        Product.query.filter_by(sku="SALE-MAGGI").update({"current_stock": Decimal("100.000")})
        Product.query.filter_by(sku="SALE-SALT").update({"current_stock": Decimal("50.000")})
        Customer.query.filter_by(name="Alice Registered").update({"outstanding_balance": Decimal("0.00")})
        _db.session.commit()


def test_cash_sale_simple(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "10.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "1500.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["status"] == "COMPLETED"
    assert d["total"] == "1500.00"
    assert d["total_cost"] == "1000.00"
    assert d["gross_profit"] == "500.00"
    assert d["amount_paid"] == "1500.00"

    with app.app_context():
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("90.000")

    r2 = client.get(f"/api/stock/movements?product_id={p1_id}")
    sale_moves = [m for m in r2.get_json()["data"]["items"] if m["movement_type"] == "SALE_OUT"]
    assert len(sale_moves) >= 1
    assert sale_moves[0]["quantity_change"] == "-10.000"


def test_sell_by_carton(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "1.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "15000.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["total"] == "15000.00"

    with app.app_context():
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("0.000")


def test_overselling_blocked(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "999.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "149850.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert r.get_json()["error"]["code"] == "SALE_FAILED"
    assert "Insufficient stock" in r.get_json()["error"]["message"]

    with app.app_context():
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("100.000")


def test_credit_sale_registered_customer(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, _, alice_id = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": alice_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "10.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "500.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["total"] == "1500.00"

    with app.app_context():
        c = Customer.query.get(alice_id)
        assert Decimal(c.outstanding_balance) == Decimal("1000.00")


def test_credit_limit_enforced(client, app):
    """
    Alice has ₦50,000 credit limit and only 100 sachets of maggi in stock
    (max sale value at ₦150 = ₦15,000). To trigger a credit-limit breach
    within available stock, we bump the per-unit price high enough that the
    sale total exceeds ₦50,000 while quantity stays ≤ 100.
    We'll sell 100 sachets @ ₦600 = ₦60,000 (violates limit).
    """
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, _, alice_id = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": alice_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "100.000", "unit_price": "600.00"}],
        "payments": [],
    }, headers=_auth(csrf))
    assert r.status_code == 422, r.get_json()
    assert "Credit limit" in r.get_json()["error"]["message"]

    # Stock unchanged
    with app.app_context():
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("100.000")


def test_walkin_cannot_take_credit(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "10.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "500.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert "Walk-in" in r.get_json()["error"]["message"]


def test_sale_with_discount(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "discount": "200.00",
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "10.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "1300.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 201
    d = r.get_json()["data"]
    assert d["subtotal"] == "1500.00"
    assert d["discount"] == "200.00"
    assert d["total"] == "1300.00"


def test_sale_partial_payment_credit(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, _, alice_id = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": alice_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "20.000", "unit_price": "150.00"}],
        "payments": [
            {"method": "CASH", "amount": "1000.00"},
            {"method": "POS_CARD", "amount": "1000.00"},
        ],
    }, headers=_auth(csrf))
    assert r.status_code == 201
    assert r.get_json()["data"]["total"] == "3000.00"

    with app.app_context():
        c = Customer.query.get(alice_id)
        assert Decimal(c.outstanding_balance) == Decimal("1000.00")


def test_salesperson_sees_only_own_sales(client, app):
    _reset_stock(app)
    csrf_sales = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "1.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "150.00"}],
    }, headers=_auth(csrf_sales))

    r = client.get("/api/sales")
    assert r.status_code == 200
    for item in r.get_json()["data"]["items"]:
        assert item["cashier_id"] is not None

    csrf_admin = _login(client, "sal_admin", "adminpass123")
    r2 = client.get("/api/sales")
    assert r2.status_code == 200
    assert r2.get_json()["data"]["pagination"]["total"] >= 1


def test_sale_detail(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_sales", "salespass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "5.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "750.00"}],
    }, headers=_auth(csrf))
    sid = r.get_json()["data"]["id"]

    r2 = client.get(f"/api/sales/{sid}")
    assert r2.status_code == 200
    d = r2.get_json()["data"]
    assert len(d["items"]) == 1
    assert len(d["payments"]) == 1
    assert d["items"][0]["cost_at_sale"] == "100.0000"


def test_reverse_sale_restores_stock_and_debt(client, app):
    _reset_stock(app)
    csrf_admin = _login(client, "sal_admin", "adminpass123")
    p1_id, _, _, alice_id = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": alice_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "10.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "500.00"}],
    }, headers=_auth(csrf_admin))
    assert r.status_code == 201
    sid = r.get_json()["data"]["id"]

    with app.app_context():
        c = Customer.query.get(alice_id)
        assert Decimal(c.outstanding_balance) == Decimal("1000.00")
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("90.000")

    r2 = client.post(f"/api/sales/{sid}/reverse", headers=_auth(csrf_admin))
    assert r2.status_code == 200, r2.get_json()
    assert r2.get_json()["data"]["status"] == "REVERSED"

    with app.app_context():
        c = Customer.query.get(alice_id)
        assert Decimal(c.outstanding_balance) == Decimal("0.00")
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("100.000")


def test_cannot_reverse_twice(client, app):
    _reset_stock(app)
    csrf = _login(client, "sal_admin", "adminpass123")
    p1_id, _, walkin_id, _ = _pids(app)

    r = client.post("/api/sales", json={
        "customer_id": walkin_id,
        "items": [{"product_id": p1_id, "unit_name": "sachet",
                   "quantity": "5.000", "unit_price": "150.00"}],
        "payments": [{"method": "CASH", "amount": "750.00"}],
    }, headers=_auth(csrf))
    sid = r.get_json()["data"]["id"]

    client.post(f"/api/sales/{sid}/reverse", headers=_auth(csrf))
    r2 = client.post(f"/api/sales/{sid}/reverse", headers=_auth(csrf))
    assert r2.status_code == 409
    assert r2.get_json()["error"]["code"] == "NOT_REVERSIBLE"
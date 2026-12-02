# backend/tests/test_purchases.py
import re
import pytest
from decimal import Decimal

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.category import Category
from app.models.product import Product, ProductUnit
from app.models.supplier import Supplier
from app.models.purchase import Purchase, PurchaseStatus
from app.models.stock_movement import StockMovement, MovementType


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="pur_admin", email="pur_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="pur_sales", email="pur_sales@t.com", role=Role.SALESPERSON)
        sales.set_password("salespass123")
        _db.session.add_all([admin, sales])

        cat = Category(name="Purchases Test Cat")
        _db.session.add(cat)
        _db.session.commit()

        # Product 1: Maggi — sachet base, carton = 100
        p1 = Product(
            name="Maggi Test", sku="MAGGI-T",
            category_id=cat.id,
            purchase_cost=Decimal("150.00"),
            selling_price=Decimal("200.00"),
            base_unit="sachet",
            current_stock=Decimal("0.000"),
            minimum_stock=Decimal("20.000"),
        )
        p1.units.append(ProductUnit(unit_name="carton", conversion_factor=Decimal("100.000")))
        # Product 2: Salt — sachet base, bag = 50
        p2 = Product(
            name="Salt Test", sku="SALT-T",
            category_id=cat.id,
            purchase_cost=Decimal("100.00"),
            selling_price=Decimal("150.00"),
            base_unit="sachet",
            current_stock=Decimal("0.000"),
            minimum_stock=Decimal("50.000"),
        )
        p2.units.append(ProductUnit(unit_name="bag", conversion_factor=Decimal("50.000")))
        _db.session.add_all([p1, p2])

        sup = Supplier(name="Test Supplier Ltd")
        _db.session.add(sup)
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
        p1 = Product.query.filter_by(sku="MAGGI-T").first()
        p2 = Product.query.filter_by(sku="SALT-T").first()
        sup = Supplier.query.filter_by(name="Test Supplier Ltd").first()
        return p1.id, p2.id, sup.id


def test_create_purchase_draft(client, app):
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "amount_paid": "0.00",
        "notes": "First draft",
        "items": [
            {
                "product_id": p1_id,
                "unit_name": "carton",
                "quantity": "5.000",
                "unit_cost": "150.00",
            },
        ],
    }, headers=_auth(csrf))
    assert r.status_code == 201, r.get_json()
    d = r.get_json()["data"]
    assert d["status"] == "DRAFT"
    # 5 cartons * 100 sachets * ₦150 = ₦75,000
    assert d["total_cost"] == "75000.00"
    assert len(d["items"]) == 1
    assert d["items"][0]["base_quantity"] == "500.000"


def test_draft_purchase_does_not_affect_stock(client, app):
    """The critical rule: creating a draft must NOT change stock."""
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    with app.app_context():
        before = Product.query.get(p1_id).current_stock

    client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "3.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))

    with app.app_context():
        after = Product.query.get(p1_id).current_stock
        assert Decimal(before) == Decimal(after)


def test_receive_purchase_updates_stock(client, app):
    """The heart of the system: receiving must increment stock correctly."""
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    # Fresh product for clean test
    with app.app_context():
        Product.query.filter_by(sku="MAGGI-T").update({"current_stock": Decimal("0.000")})
        Product.query.filter_by(sku="MAGGI-T").update({"average_cost": Decimal("0.0000")})
        _db.session.commit()

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "5.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]

    r2 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r2.status_code == 200, r2.get_json()
    assert r2.get_json()["data"]["status"] == "RECEIVED"

    with app.app_context():
        p = Product.query.get(p1_id)
        # 5 cartons * 100 sachets = 500 sachets
        assert Decimal(p.current_stock) == Decimal("500.000")
        # Weighted avg: 0 * 0 + 500 * 150 = 75000 / 500 = 150
        assert Decimal(p.average_cost) == Decimal("150.0000")

    # Stock movement record exists
    r3 = client.get(f"/api/stock/movements?product_id={p1_id}&reference_type=PURCHASE&reference_id={pid}")
    movements = r3.get_json()["data"]["items"]
    assert len(movements) == 1
    assert movements[0]["movement_type"] == "PURCHASE_IN"
    assert movements[0]["quantity_change"] == "500.000"


def test_weighted_average_on_second_purchase(client, app):
    """Buying at a different price must update weighted average."""
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    # Reset product to known state: 500 @ ₦150 average
    with app.app_context():
        Product.query.filter_by(sku="MAGGI-T").update({
            "current_stock": Decimal("500.000"),
            "average_cost": Decimal("150.0000"),
        })
        _db.session.commit()

    # Now buy 100 more at ₦200/unit (i.e., 1 carton at ₦200/unit = ₦20,000)
    # New total value = 500*150 + 100*200 = 75000 + 20000 = 95000
    # New total qty = 600
    # New avg = 95000 / 600 = 158.3333
    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "1.000", "unit_cost": "200.00"}],
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]

    r2 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r2.status_code == 200

    with app.app_context():
        p = Product.query.get(p1_id)
        assert Decimal(p.current_stock) == Decimal("600.000")
        # Allow tiny rounding differences
        assert abs(Decimal(p.average_cost) - Decimal("158.3333")) < Decimal("0.001")


def test_cannot_receive_twice(client, app):
    """Receiving the same purchase twice must be rejected."""
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "1.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]

    r1 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r1.status_code == 200

    r2 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r2.status_code == 409
    assert r2.get_json()["error"]["code"] == "ALREADY_RECEIVED"


def test_create_purchase_invalid_unit(client, app):
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "bogus-unit",
                   "quantity": "1.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 422
    assert r.get_json()["error"]["code"] == "INVALID_ITEM"


def test_create_purchase_salesperson_forbidden(client, app):
    csrf = _login(client, "pur_sales", "salespass123")
    p1_id, _, sup_id = _pids(app)

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "1.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))
    assert r.status_code == 403


def test_cancel_purchase(client, app):
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, _, sup_id = _pids(app)

    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "items": [{"product_id": p1_id, "unit_name": "carton",
                   "quantity": "1.000", "unit_cost": "150.00"}],
    }, headers=_auth(csrf))
    pid = r.get_json()["data"]["id"]

    r2 = client.post(f"/api/purchases/{pid}/cancel", headers=_auth(csrf))
    assert r2.status_code == 200
    assert r2.get_json()["data"]["status"] == "CANCELLED"

    # Cannot receive a cancelled purchase
    r3 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r3.status_code == 409
    assert r3.get_json()["error"]["code"] == "CANCELLED"


def test_receive_multiple_items_and_products(client, app):
    """Receiving a multi-line, multi-product purchase must apply all correctly."""
    csrf = _login(client, "pur_admin", "adminpass123")
    p1_id, p2_id, sup_id = _pids(app)

    # Reset both
    with app.app_context():
        Product.query.filter_by(sku="MAGGI-T").update({
            "current_stock": Decimal("0.000"), "average_cost": Decimal("0.0000"),
        })
        Product.query.filter_by(sku="SALT-T").update({
            "current_stock": Decimal("0.000"), "average_cost": Decimal("0.0000"),
        })
        _db.session.commit()

    # Maggi: 2 cartons @ ₦150/unit = 200 sachets * 150 = ₦30,000
    # Salt: 1 bag @ ₦100/unit = 50 sachets * 100 = ₦5,000
    # Total = ₦35,000
    r = client.post("/api/purchases", json={
        "supplier_id": sup_id,
        "amount_paid": "35000.00",
        "items": [
            {"product_id": p1_id, "unit_name": "carton",
             "quantity": "2.000", "unit_cost": "150.00"},
            {"product_id": p2_id, "unit_name": "bag",
             "quantity": "1.000", "unit_cost": "100.00"},
        ],
    }, headers=_auth(csrf))
    assert r.status_code == 201
    d = r.get_json()["data"]
    assert d["total_cost"] == "35000.00"
    assert len(d["items"]) == 2

    pid = d["id"]
    r2 = client.post(f"/api/purchases/{pid}/receive", headers=_auth(csrf))
    assert r2.status_code == 200

    with app.app_context():
        maggi = Product.query.get(p1_id)
        salt = Product.query.get(p2_id)
        assert Decimal(maggi.current_stock) == Decimal("200.000")
        assert Decimal(salt.current_stock) == Decimal("50.000")
        assert Decimal(maggi.average_cost) == Decimal("150.0000")
        assert Decimal(salt.average_cost) == Decimal("100.0000")

    # Verify 2 stock movement rows exist for this purchase
    r3 = client.get(f"/api/stock/movements?reference_type=PURCHASE&reference_id={pid}")
    movements = r3.get_json()["data"]["items"]
    assert len(movements) == 2
# backend/tests/test_analytics.py
import re
import pytest
from datetime import datetime, timezone
from decimal import Decimal

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role
from app.models.category import Category
from app.models.product import Product
from app.models.customer import Customer
from app.models.sale import Sale, SaleItem, SaleStatus
from app.models.payment import Payment, PaymentMethod as SalePaymentMethod
from app.models.expense import Expense, ExpenseCategory, PaymentMethod as ExpensePaymentMethod
from app.models.supplier import Supplier
from app.models.purchase import Purchase, PurchaseItem, PurchaseStatus


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.drop_all()
        _db.create_all()

        admin = User(username="ana_admin", email="ana_admin@t.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales_u = User(username="ana_sales", email="ana_sales@t.com", role=Role.SALESPERSON)
        sales_u.set_password("salespass123")
        _db.session.add_all([admin, sales_u])

        cat = Category(name="Ana Cat")
        _db.session.add(cat)
        _db.session.commit()

        p1 = Product(
            name="Test Prod A", sku="ANA-A", category_id=cat.id,
            purchase_cost=Decimal("100.00"), selling_price=Decimal("150.00"),
            base_unit="piece", current_stock=Decimal("100.000"),
            minimum_stock=Decimal("10.000"), average_cost=Decimal("100.0000"),
        )
        p2 = Product(
            name="Test Prod B", sku="ANA-B", category_id=cat.id,
            purchase_cost=Decimal("50.00"), selling_price=Decimal("80.00"),
            base_unit="piece", current_stock=Decimal("5.000"),  # low stock
            minimum_stock=Decimal("10.000"), average_cost=Decimal("50.0000"),
        )
        _db.session.add_all([p1, p2])

        walkin = Customer(name="Walk-in Customer", credit_limit=Decimal("0"), outstanding_balance=Decimal("0"))
        alice = Customer(name="Alice Ana", credit_limit=Decimal("50000"), outstanding_balance=Decimal("2000"))
        _db.session.add_all([walkin, alice])

        sup = Supplier(name="Ana Supplier")
        _db.session.add(sup)

        ecat = ExpenseCategory(name="Rent")
        _db.session.add(ecat)

        _db.session.commit()

        # Create a completed sale today: 10 × Prod A @ ₦150 = ₦1,500 (cost ₦1,000)
        sale = Sale(
            reference="ANA-SALE-1", customer_id=walkin.id, cashier_id=admin.id,
            status=SaleStatus.COMPLETED,
            subtotal=Decimal("1500.00"), discount=Decimal("0.00"),
            total=Decimal("1500.00"), total_cost=Decimal("1000.00"),
        )
        db_session = _db.session
        db_session.add(sale)
        db_session.flush()
        sale.items.append(SaleItem(
            product_id=p1.id, unit_name="piece", quantity=Decimal("10.000"),
            conversion_factor=Decimal("1.000"), unit_price=Decimal("150.00"),
            cost_at_sale=Decimal("100.0000"), line_total=Decimal("1500.00"),
        ))
        sale.payments.append(Payment(
            amount=Decimal("1500.00"), method=SalePaymentMethod.CASH,
            is_confirmed=True, received_by_id=admin.id,
        ))

        # Expense today: ₦500
        exp = Expense(
            category_id=ecat.id, amount=Decimal("500.00"),
            description="Test expense", expense_date=datetime.now(timezone.utc),
            payment_method=ExpensePaymentMethod.CASH, recorded_by_id=admin.id,
        )
        db_session.add(exp)

        # Purchase received with balance owed: total ₦5,000, paid ₦2,000 → owes ₦3,000
        pur = Purchase(
            reference="ANA-PUR-1", supplier_id=sup.id,
            status=PurchaseStatus.RECEIVED,
            total_cost=Decimal("5000.00"), amount_paid=Decimal("2000.00"),
            created_by_id=admin.id,
        )
        db_session.add(pur)

        db_session.commit()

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


# ---------- tests ----------

def test_dashboard_requires_auth(client):
    r = client.get("/api/analytics/dashboard")
    assert r.status_code == 401


def test_dashboard_admin(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/dashboard")
    assert r.status_code == 200, r.get_json()
    d = r.get_json()["data"]
    assert "today" in d
    assert "this_month" in d
    assert "inventory" in d
    assert "alerts" in d
    assert "best_sellers_this_month" in d


def test_dashboard_today_sales(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/dashboard")
    d = r.get_json()["data"]
    assert Decimal(d["today"]["sales_revenue"]) >= Decimal("1500.00")
    assert d["today"]["sales_count"] >= 1


def test_dashboard_net_profit_computed(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/dashboard")
    m = r.get_json()["data"]["this_month"]
    gross = Decimal(m["gross_profit"])
    expenses = Decimal(m["expenses"])
    net = Decimal(m["net_profit"])
    assert net == gross - expenses


def test_dashboard_low_stock_alert(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/dashboard")
    alerts = r.get_json()["data"]["alerts"]
    assert alerts["low_stock_count"] >= 1  # Prod B has stock 5, min 10


def test_salesperson_can_view_dashboard(client):
    """Dashboard is available to everyone."""
    _login(client, "ana_sales", "salespass123")
    r = client.get("/api/analytics/dashboard")
    assert r.status_code == 200


def test_salesperson_cannot_view_reports(client):
    """Reports (profit-loss etc.) are admin-only."""
    _login(client, "ana_sales", "salespass123")
    assert client.get("/api/analytics/profit-loss").status_code == 403
    assert client.get("/api/analytics/sales").status_code == 403
    assert client.get("/api/analytics/products").status_code == 403
    assert client.get("/api/analytics/stock-valuation").status_code == 403


def test_profit_loss(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/profit-loss")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert "revenue" in d
    assert "cost_of_goods_sold" in d
    assert "gross_profit" in d
    assert "operating_expenses" in d
    assert "net_profit" in d

    # Verify the P&L math
    rev = Decimal(d["revenue"])
    cogs = Decimal(d["cost_of_goods_sold"])
    gross = Decimal(d["gross_profit"])
    exp = Decimal(d["operating_expenses"])
    net = Decimal(d["net_profit"])
    assert gross == rev - cogs
    assert net == gross - exp


def test_sales_report(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/sales")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert "daily_breakdown" in d
    assert "total_revenue" in d


def test_sales_report_date_filter(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/sales?date_from=2020-01-01&date_to=2020-01-31")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert Decimal(d["total_revenue"]) == Decimal("0.00")


def test_sales_report_invalid_date(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/sales?date_from=not-a-date")
    assert r.status_code == 422


def test_products_report(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/products")
    assert r.status_code == 200
    products = r.get_json()["data"]["products"]
    assert len(products) >= 1
    # Verify revenue − cost = gross_profit per product
    for p in products:
        rev = Decimal(p["revenue"])
        cost = Decimal(p["cost"])
        gross = Decimal(p["gross_profit"])
        assert gross == rev - cost


def test_best_sellers(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/best-sellers")
    assert r.status_code == 200
    assert "best_sellers" in r.get_json()["data"]


def test_best_sellers_limit(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/best-sellers?limit=1")
    assert r.status_code == 200
    assert len(r.get_json()["data"]["best_sellers"]) <= 1


def test_stock_valuation(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/stock-valuation")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert "total_cost_value" in d
    assert "total_retail_value" in d
    assert "items" in d

    # Total cost = sum of each item's cost_value
    items = d["items"]
    total_from_items = sum(Decimal(i["cost_value"]) for i in items)
    assert Decimal(d["total_cost_value"]) == total_from_items


def test_stock_valuation_marks_low_stock(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/stock-valuation")
    items = r.get_json()["data"]["items"]
    # Prod B has stock 5, min 10 → should be low stock
    prod_b = next((i for i in items if i["name"] == "Test Prod B"), None)
    assert prod_b is not None
    assert prod_b["is_low_stock"] is True


def test_customer_debts(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/customer-debts")
    assert r.status_code == 200
    d = r.get_json()["data"]
    assert "total_outstanding" in d
    assert "customers" in d
    # Alice owes ₦2,000
    assert Decimal(d["total_outstanding"]) >= Decimal("2000.00")
    alice = next((c for c in d["customers"] if c["name"] == "Alice Ana"), None)
    assert alice is not None


def test_supplier_balances(client):
    _login(client, "ana_admin", "adminpass123")
    r = client.get("/api/analytics/supplier-balances")
    assert r.status_code == 200
    d = r.get_json()["data"]
    # Supplier owes ₦3,000 (total ₦5,000 − paid ₦2,000)
    assert Decimal(d["total_owed"]) >= Decimal("3000.00")
    supplier = next((s for s in d["suppliers"] if s["name"] == "Ana Supplier"), None)
    assert supplier is not None
    assert Decimal(supplier["owed"]) == Decimal("3000.00")
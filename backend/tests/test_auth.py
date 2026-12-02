# backend/tests/test_auth.py
import re
import pytest

from app import create_app
from app.extensions import db as _db
from app.models.user import User, Role


@pytest.fixture(scope="module")
def app():
    app = create_app("testing")
    with app.app_context():
        # Guarantee clean slate regardless of previous run
        _db.drop_all()
        _db.create_all()

        admin = User(username="testadmin", email="testadmin@test.com", role=Role.ADMINISTRATOR)
        admin.set_password("adminpass123")
        sales = User(username="testsales", email="testsales@test.com", role=Role.SALESPERSON)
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


def _login(client, username, password):
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    return r, _extract_csrf(r)


def _auth(csrf):
    return {"X-CSRF-TOKEN": csrf} if csrf else {}


# ---- tests ----

def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.get_json()["data"]["status"] == "ok"


def test_login_success_admin(client):
    r, csrf = _login(client, "testadmin", "adminpass123")
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["role"] == "ADMINISTRATOR"
    assert csrf is not None


def test_login_success_sales(client):
    r, _ = _login(client, "testsales", "salespass123")
    assert r.status_code == 200
    assert r.get_json()["data"]["role"] == "SALESPERSON"


def test_login_wrong_password(client):
    r, _ = _login(client, "testadmin", "wrongpass")
    assert r.status_code == 401
    assert r.get_json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_unknown_user(client):
    r, _ = _login(client, "nobody", "whatever")
    assert r.status_code == 401


def test_me_requires_auth(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401


def test_me_after_login(client):
    _login(client, "testadmin", "adminpass123")
    r = client.get("/api/auth/me")
    assert r.status_code == 200
    assert r.get_json()["data"]["username"] == "testadmin"


def test_logout_clears_cookies(client):
    _, csrf = _login(client, "testadmin", "adminpass123")
    r = client.post("/api/auth/logout", headers=_auth(csrf))
    assert r.status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_salesperson_can_access_own_profile(client):
    _login(client, "testsales", "salespass123")
    r = client.get("/api/auth/me")
    assert r.status_code == 200
    assert r.get_json()["data"]["role"] == "SALESPERSON"


def test_change_password(client):
    _, csrf = _login(client, "testsales", "salespass123")
    r = client.put("/api/auth/password",
                   json={"current_password": "salespass123", "new_password": "newpass456"},
                   headers=_auth(csrf))
    assert r.status_code == 200
    # restore
    _, csrf2 = _login(client, "testsales", "newpass456")
    client.put("/api/auth/password",
               json={"current_password": "newpass456", "new_password": "salespass123"},
               headers=_auth(csrf2))


def test_change_password_wrong_current(client):
    _, csrf = _login(client, "testadmin", "adminpass123")
    r = client.put("/api/auth/password",
                   json={"current_password": "wrong", "new_password": "whatever123"},
                   headers=_auth(csrf))
    assert r.status_code == 401
    assert r.get_json()["error"]["code"] == "INVALID_PASSWORD"
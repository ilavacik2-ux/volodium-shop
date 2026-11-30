import pytest
import os
import tempfile
from fastapi.testclient import TestClient
import database as db

# Point to temporary DB before importing server
_fd, _tmp_path = tempfile.mkstemp(suffix=".db")
os.close(_fd)
db.DB_PATH = _tmp_path
db.init_db()

import server
from server import app

client = TestClient(app)

@pytest.fixture(autouse=True)
def clean_db():
    db.init_db()
    db.set_maintenance_status(False)
    yield


def test_customer_request_code_and_verify():
    email = "customer1@mail.ru"
    # 1. Request code
    resp = client.post("/api/customer/request-code", json={"email": email})
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "dev_code" in data
    code = data["dev_code"]

    # 2. Verify with wrong code
    bad_resp = client.post("/api/customer/verify-code", json={"email": email, "code": "0000"})
    assert bad_resp.status_code == 400

    # 3. Verify with correct code
    good_resp = client.post("/api/customer/verify-code", json={"email": email, "code": code})
    assert good_resp.status_code == 200
    assert "vp_customer_session" in good_resp.cookies
    cust_data = good_resp.json()
    assert cust_data["customer"]["email"] == email

    # 4. GET /api/customer/me with session cookie
    me_resp = client.get("/api/customer/me", cookies=good_resp.cookies)
    assert me_resp.status_code == 200
    assert me_resp.json()["authenticated"] is True
    assert me_resp.json()["customer"]["email"] == email


def test_order_creation_and_discount_block():
    email = "discount_test@mail.ru"
    # Auth customer
    req = client.post("/api/customer/request-code", json={"email": email})
    code = req.json()["dev_code"]
    verify = client.post("/api/customer/verify-code", json={"email": email, "code": code, "name": "Алина", "phone": "+79991112233"})
    cookies = verify.cookies

    # Order 1: Apply START promo
    order_payload = {
        "items": [{"id": "p1", "name": "Fleur Narcotique", "volume": "5 мл", "qty": 1, "price": 2500}],
        "subtotal": 2500,
        "discount_amount": 250,
        "promo_code": "СТАРТ",
        "total_price": 2250,
        "delivery_type": "СДЭК",
        "delivery_address": "Москва",
        "messenger": "Telegram"
    }

    resp1 = client.post("/api/orders/create", json=order_payload, cookies=cookies)
    assert resp1.status_code == 200
    order1 = resp1.json()["order"]
    assert order1["order_number"].startswith("VP-")
    assert order1["total_price"] == 2250

    # Order 2: Attempt to apply START promo again -> Must be rejected with 400!
    resp2 = client.post("/api/orders/create", json=order_payload, cookies=cookies)
    assert resp2.status_code == 400
    assert "уже была использована" in resp2.json()["detail"]

    # Order 3: Order without promo -> Must succeed!
    order_payload_no_promo = {
        "items": [{"id": "p1", "name": "Fleur Narcotique", "volume": "5 мл", "qty": 1, "price": 2500}],
        "subtotal": 2500,
        "discount_amount": 0,
        "promo_code": "",
        "total_price": 2500,
        "delivery_type": "СДЭК",
        "delivery_address": "Москва",
        "messenger": "Telegram"
    }
    resp3 = client.post("/api/orders/create", json=order_payload_no_promo, cookies=cookies)
    assert resp3.status_code == 200


def test_maintenance_mode_middleware():
    # Turn ON maintenance mode
    db.set_maintenance_status(True, "Сервис на техническом обслуживании")

    # Public API should return 503
    api_resp = client.post("/api/customer/request-code", json={"email": "any@mail.ru"})
    assert api_resp.status_code == 503
    assert api_resp.json()["maintenance"] is True

    # Public storefront HTML should return 503
    page_resp = client.get("/catalog.html")
    assert page_resp.status_code == 503
    assert "техническ" in page_resp.text.lower()

    # Admin path should NOT be blocked by maintenance mode!
    admin_path = server.VP_ADMIN_PATH
    admin_resp = client.get(admin_path)
    # Admin returns 404 (cloaked without token) or 200, but NOT 503 maintenance
    assert admin_resp.status_code != 503

    # Turn OFF maintenance mode
    db.set_maintenance_status(False)


def test_guest_order_creation():
    db.set_maintenance_status(False)
    guest_payload = {
        "items": [{"id": "p2", "name": "Baccarat Rouge 540", "volume": "10 мл", "qty": 1, "price": 4500}],
        "subtotal": 4500,
        "discount_amount": 0,
        "promo_code": "",
        "total_price": 4500,
        "delivery_type": "СДЭК",
        "delivery_address": "Санкт-Петербург",
        "messenger": "Telegram",
        "customer_name": "Илья",
        "customer_phone": "+79991234567"
    }
    # No cookies or session token passed
    resp = client.post("/api/orders/create", json=guest_payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert data["order"]["customer_name"] == "Илья"
    assert data["order"]["order_number"].startswith("VP-")


def test_customer_otp_rate_limiting():
    test_email = "ratelimit_test@volodium.ru"
    # Send 5 requests -> OK
    for _ in range(5):
        r = client.post("/api/customer/request-code", json={"email": test_email})
        assert r.status_code == 200
    # 6th request must be rejected with 429 Too Many Requests
    r_blocked = client.post("/api/customer/request-code", json={"email": test_email})
    assert r_blocked.status_code == 429
    assert "Слишком много запросов" in r_blocked.json()["detail"]

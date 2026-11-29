import pytest
import os
import io
import csv
import tempfile
from fastapi.testclient import TestClient
import database as db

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


def get_admin_cookies():
    raw_token = "admin_test_session_token_e2e"
    token_hash = db.hash_token(raw_token)
    now = 2000000000.0  # far future
    with db.get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO admin_sessions (token_hash, operator_role, operator_name, ip, user_agent, expires_at, created_at) VALUES (?, 'owner', 'Admin Vova', '127.0.0.1', 'pytest', ?, ?)",
            (token_hash, now, 1000.0),
        )
        conn.commit()
    gate_cookie = server.sign_gate_cookie("owner", 86400)
    return {
        server.SESSION_COOKIE_NAME: raw_token,
        server.GATE_COOKIE_NAME: gate_cookie
    }


def test_maintenance_mode_lifecycle_and_admin_bypass():
    admin_cookies = get_admin_cookies()

    # 1. Storefront is normally online
    res = client.get("/")
    assert res.status_code == 200

    # 2. Admin activates maintenance mode
    res = client.post(
        "/api/admin/maintenance",
        json={"enabled": True, "message": "Плановое обновление витрины бутика"},
        cookies=admin_cookies
    )
    assert res.status_code == 200
    assert res.json()["maintenance_mode"] is True

    # 3. Public visitor gets 503 HTML with branded maintenance page
    res = client.get("/")
    assert res.status_code == 503
    assert "Плановое обновление витрины бутика" in res.text
    assert "VOLODIUM PARFUM" in res.text
    assert "Технические работы" in res.text

    # Public visitor accessing catalog.html gets 503 HTML
    res = client.get("/catalog.html")
    assert res.status_code == 503
    assert "Технические работы" in res.text

    # Public visitor accessing customer API gets 503 JSON
    res = client.post("/api/customer/request-code", json={"email": "visitor@example.com"})
    assert res.status_code == 503
    assert res.json().get("maintenance") is True

    # 4. Admin bypasses maintenance mode
    res = client.get("/", cookies=admin_cookies)
    assert res.status_code == 200

    res = client.get("/api/admin/customers", cookies=admin_cookies)
    assert res.status_code == 200

    # 5. Admin deactivates maintenance mode
    res = client.post(
        "/api/admin/maintenance",
        json={"enabled": False},
        cookies=admin_cookies
    )
    assert res.status_code == 200
    assert res.json()["maintenance_mode"] is False

    # 6. Public visitor is back online
    res = client.get("/")
    assert res.status_code == 200


def test_customer_full_auth_order_discount_lifecycle():
    admin_cookies = get_admin_cookies()

    # 1. Customer requests OTP code
    email = "luxury.buyer@volodium.ru"
    req_res = client.post("/api/customer/request-code", json={"email": email, "name": "Анна"})
    assert req_res.status_code == 200
    dev_code = req_res.json().get("dev_code")
    assert dev_code is not None

    # 2. Customer verifies OTP code
    verify_res = client.post("/api/customer/verify-code", json={"email": email, "code": dev_code})
    assert verify_res.status_code == 200
    assert verify_res.json()["authenticated"] is True
    assert verify_res.json()["customer"]["discount_used"] == 0

    cust_session_cookie = verify_res.cookies.get(server.CUSTOMER_COOKIE_NAME)
    assert cust_session_cookie is not None
    cust_cookies = {server.CUSTOMER_COOKIE_NAME: cust_session_cookie}

    # Verify /api/customer/me
    me_res = client.get("/api/customer/me", cookies=cust_cookies)
    assert me_res.status_code == 200
    assert me_res.json()["customer"]["email"] == email

    # 3. Customer places first order with welcome discount (СТАРТ)
    order_payload = {
        "items": [
            {"id": "aventus-10ml", "title": "Creed Aventus", "volume": "10ml", "price": 4500, "quantity": 1}
        ],
        "subtotal": 4500,
        "discount_amount": 450,
        "promo_code": "СТАРТ",
        "total_price": 4050,
        "delivery_type": "courier",
        "delivery_address": "Москва, Тверская, 1",
        "comment": "Позвонить перед доставкой",
        "customer_name": "Анна",
        "customer_phone": "+7 (999) 777-66-55",
        "messenger": "Telegram"
    }

    order_res = client.post("/api/orders/create", json=order_payload, cookies=cust_cookies)
    assert order_res.status_code == 200
    order_data = order_res.json()
    assert order_data["ok"] is True
    assert order_data["order_number"].startswith("VP-")
    order_id = order_data["order_id"]

    # 4. Check customer me: discount_used is now 1
    me_res2 = client.get("/api/customer/me", cookies=cust_cookies)
    assert me_res2.json()["customer"]["discount_used"] == 1

    # 5. Customer attempts second order with welcome discount -> BLOCKED (HTTP 400)
    second_discount_payload = dict(order_payload)
    second_res = client.post("/api/orders/create", json=second_discount_payload, cookies=cust_cookies)
    assert second_res.status_code == 400
    assert "уже была использована" in second_res.json()["detail"]

    # 6. Customer places second order without discount promo -> SUCCESS
    normal_order_payload = dict(order_payload)
    normal_order_payload["promo_code"] = ""
    normal_order_payload["discount_amount"] = 0
    normal_order_payload["total_price"] = 4500
    normal_res = client.post("/api/orders/create", json=normal_order_payload, cookies=cust_cookies)
    assert normal_res.status_code == 200
    assert normal_res.json()["ok"] is True

    # 7. Admin views customer in CRM
    crm_res = client.get("/api/admin/customers", cookies=admin_cookies)
    assert crm_res.status_code == 200
    crm_data = crm_res.json()
    assert crm_data["total_customers"] >= 1
    assert crm_data["total_orders"] >= 2

    matching_cust = next(c for c in crm_data["customers"] if c["email"] == email)
    assert matching_cust["orders_count"] == 2
    assert matching_cust["total_spent"] == 8550
    assert matching_cust["discount_used"] == 1
    cust_id = matching_cust["id"]

    # 8. Admin toggles discount eligibility back to available (0)
    toggle_res = client.post(f"/api/admin/customers/{cust_id}/toggle-discount", cookies=admin_cookies)
    assert toggle_res.status_code == 200
    assert toggle_res.json()["discount_used"] == 0

    # Customer me confirms discount is available again
    me_res3 = client.get("/api/customer/me", cookies=cust_cookies)
    assert me_res3.json()["customer"]["discount_used"] == 0

    # 9. Admin updates order status to 'shipped'
    status_res = client.patch(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "shipped"},
        cookies=admin_cookies
    )
    assert status_res.status_code == 200

    # Check customer detail orders
    detail_res = client.get(f"/api/admin/customers/{cust_id}", cookies=admin_cookies)
    assert detail_res.status_code == 200
    orders = detail_res.json()["orders"]
    matching_order = next(o for o in orders if o["id"] == order_id)
    assert matching_order["status"] == "shipped"

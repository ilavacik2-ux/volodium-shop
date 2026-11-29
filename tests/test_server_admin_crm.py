import pytest
import os
import io
import csv
import tempfile
import openpyxl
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
    # Create an admin session directly in DB
    raw_token = "admin_test_session_token_12345"
    token_hash = db.hash_token(raw_token)
    now = 2000000000.0  # far future
    with db.get_db() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO admin_sessions (token_hash, operator_role, operator_name, ip, user_agent, expires_at, created_at) VALUES (?, 'owner', 'Admin Vova', '127.0.0.1', 'pytest', ?, ?)",
            (token_hash, now, 1000.0),
        )
        conn.commit()
    # Signed gate cookie
    gate_cookie = server.sign_gate_cookie("owner", 86400)
    return {
        server.SESSION_COOKIE_NAME: raw_token,
        server.GATE_COOKIE_NAME: gate_cookie
    }


def test_admin_customers_list_and_detail():
    cookies = get_admin_cookies()
    # Create customer & order
    c = db.get_or_create_customer("crm_user@test.ru", name="Дмитрий", phone="+79990001122")
    db.create_order({
        "customer_id": c["id"],
        "customer_email": c["email"],
        "customer_name": c["name"],
        "customer_phone": c["phone"],
        "items": [{"id": "p1", "name": "Aventus", "qty": 1, "price": 4000}],
        "subtotal": 4000,
        "total_price": 4000,
    })

    # List customers
    resp = client.get("/api/admin/customers", cookies=cookies)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 1
    assert any(cust["email"] == "crm_user@test.ru" for cust in data["customers"])
    assert "aggregates" in data

    # Get customer detail
    det_resp = client.get(f"/api/admin/customers/{c['id']}", cookies=cookies)
    assert det_resp.status_code == 200
    det = det_resp.json()
    assert det["customer"]["email"] == "crm_user@test.ru"
    assert len(det["orders"]) == 1


def test_admin_toggle_discount_and_order_status():
    cookies = get_admin_cookies()
    c = db.get_or_create_customer("toggle@test.ru")
    assert c["discount_used"] == 0

    # Toggle to 1
    resp1 = client.post(f"/api/admin/customers/{c['id']}/toggle-discount", cookies=cookies)
    assert resp1.status_code == 200
    assert resp1.json()["discount_used"] == 1

    # Create order and update status
    ord_obj = db.create_order({
        "customer_id": c["id"],
        "customer_email": c["email"],
        "customer_name": "Test",
        "customer_phone": "+7999",
        "items": [],
        "subtotal": 1000,
        "total_price": 1000,
    })
    patch_resp = client.patch(f"/api/admin/orders/{ord_obj['id']}/status", json={"status": "shipped"}, cookies=cookies)
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "shipped"


def test_admin_tilda_import_csv_and_xlsx():
    cookies = get_admin_cookies()

    # 1. Test CSV Import
    csv_content = "Email;Name;Phone\nclient1@tilda.ru;Александр;+79001112233\nclient2@tilda.ru;Елена;+79004445566\n"
    files = {"file": ("tilda_export.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    resp_csv = client.post("/api/admin/customers/import-tilda", files=files, cookies=cookies)
    assert resp_csv.status_code == 200
    assert resp_csv.json()["imported"] == 2

    # 2. Test XLSX Import
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["Email", "Имя", "Телефон"])
    ws.append(["excel_client@tilda.ru", "Михаил", "+79112223344"])
    xlsx_io = io.BytesIO()
    wb.save(xlsx_io)
    xlsx_io.seek(0)

    files_xlsx = {"file": ("tilda.xlsx", xlsx_io, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    resp_xlsx = client.post("/api/admin/customers/import-tilda", files=files_xlsx, cookies=cookies)
    assert resp_xlsx.status_code == 200
    assert resp_xlsx.json()["imported"] == 1

    # Verify past Tilda customers have discount_used = 1
    imported_c = db.get_customer_by_email("excel_client@tilda.ru")
    assert imported_c is not None
    assert imported_c["discount_used"] == 1


def test_admin_maintenance_toggle_endpoints():
    cookies = get_admin_cookies()

    # GET maintenance status
    get_res = client.get("/api/admin/maintenance", cookies=cookies)
    assert get_res.status_code == 200
    assert get_res.json()["enabled"] is False

    # POST toggle maintenance ON
    post_res = client.post("/api/admin/maintenance", json={"enabled": True, "message": "Плановое обновление витрины"}, cookies=cookies)
    assert post_res.status_code == 200
    assert post_res.json()["enabled"] is True

    # Check GET again
    get_res2 = client.get("/api/admin/maintenance", cookies=cookies)
    assert get_res2.json()["enabled"] is True
    assert get_res2.json()["message"] == "Плановое обновление витрины"

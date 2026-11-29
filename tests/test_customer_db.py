import pytest
import os
import tempfile
import database as db

@pytest.fixture(autouse=True)
def test_db(monkeypatch):
    fd, tmp_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    monkeypatch.setattr(db, "DB_PATH", tmp_path)
    db.init_db()
    yield
    try:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
    except Exception:
        pass


def test_customer_creation_and_lookup():
    cust = db.get_or_create_customer("test@example.com", name="Иван", phone="+79991234567")
    assert cust["email"] == "test@example.com"
    assert cust["name"] == "Иван"
    assert cust["phone"] == "+79991234567"
    assert cust["discount_used"] == 0

    # Lookup by email
    found = db.get_customer_by_email("TEST@example.com") # case-insensitive
    assert found is not None
    assert found["id"] == cust["id"]


def test_auth_code_flow():
    email = "client@volodium.ru"
    # Create code
    assert db.create_auth_code(email, "1234") is True
    
    # Verify wrong code
    ok, msg = db.verify_auth_code(email, "9999")
    assert ok is False
    assert "Неверный код" in msg

    # Verify correct code
    ok, msg = db.verify_auth_code(email, "1234")
    assert ok is True

    # Cannot reuse verified code
    ok2, _ = db.verify_auth_code(email, "1234")
    assert ok2 is False


def test_customer_session():
    cust = db.get_or_create_customer("vip@volodium.ru")
    raw_token = db.create_customer_session(cust["id"], ip="127.0.0.1", user_agent="Mozilla")
    assert raw_token is not None

    session_cust = db.get_customer_by_session(raw_token)
    assert session_cust is not None
    assert session_cust["id"] == cust["id"]

    db.revoke_customer_session(raw_token)
    assert db.get_customer_by_session(raw_token) is None


def test_order_creation_and_discount_enforcement():
    cust = db.get_or_create_customer("buyer@volodium.ru", name="Анна", phone="+79110000000")
    order_data = {
        "customer_id": cust["id"],
        "customer_email": cust["email"],
        "customer_name": cust["name"],
        "customer_phone": cust["phone"],
        "messenger": "Telegram",
        "delivery_type": "СДЭК",
        "delivery_address": "Москва, Арбат 1",
        "comment": "Позвонить перед доставкой",
        "items": [{"id": "p1", "name": "Baccarat Rouge", "volume": "10 мл", "qty": 1, "price": 3500}],
        "subtotal": 3500,
        "discount_amount": 350,
        "promo_code": "СТАРТ",
        "total_price": 3150
    }

    order = db.create_order(order_data)
    assert order["order_number"].startswith("VP-")
    assert order["total_price"] == 3150

    # Verify customer discount_used was set to 1
    updated_cust = db.get_customer_by_id(cust["id"])
    assert updated_cust["discount_used"] == 1

    # Verify order is in customer orders list
    orders = db.get_customer_orders(cust["id"])
    assert len(orders) == 1
    assert orders[0]["order_number"] == order["order_number"]


def test_admin_customers_stats_and_discount_toggle():
    c1 = db.get_or_create_customer("c1@v.ru", name="Клиент 1")
    db.toggle_customer_discount(c1["id"], discount_used=1)
    assert db.get_customer_by_id(c1["id"])["discount_used"] == 1

    db.toggle_customer_discount(c1["id"], discount_used=0)
    assert db.get_customer_by_id(c1["id"])["discount_used"] == 0

    stats = db.get_all_customers_with_stats()
    assert stats["total"] >= 1


def test_maintenance_mode():
    status = db.get_maintenance_status()
    assert status["enabled"] is False

    db.set_maintenance_status(True, "Обновление витрины")
    status2 = db.get_maintenance_status()
    assert status2["enabled"] is True
    assert status2["message"] == "Обновление витрины"

    db.set_maintenance_status(False)
    assert db.get_maintenance_status()["enabled"] is False


def test_tilda_import():
    rows = [
        {"Email": "tilda1@mail.ru", "Name": "Алексей", "Phone": "+79998887766"},
        {"email": "tilda2@mail.ru", "имя": "Ольга", "телефон": "+79995554433"}
    ]
    res = db.import_tilda_customers(rows)
    assert res["imported"] == 2
    assert res["skipped"] == 0

    c = db.get_customer_by_email("tilda1@mail.ru")
    assert c is not None
    assert c["name"] == "Алексей"
    assert c["discount_used"] == 1  # past customers default to discount_used = 1

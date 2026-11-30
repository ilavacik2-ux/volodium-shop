"""
VOLODIUM PARFUM — SQLite WAL Database Engine & Security Persistence
Autonomous database for Perfumes (265+), Aroma Boxes (9+), Secret Boxes (3),
Site Content CMS, Bulk Price Snapshots (with 1-click Rollback),
PBKDF2 Auth, Dual Gateway Token Roles, Rate Limiting & Local Audit Logs.
"""

import sqlite3
import json
import os
import re
import time
import hmac
import hashlib
import secrets
from contextlib import contextmanager
from typing import List, Dict, Any, Optional, Tuple, Iterator

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "volodium_database.db")
PERFUMES_JS_PATH = os.path.join(BASE_DIR, "assets", "data", "perfumes.js")


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA temp_store=MEMORY;")
    conn.execute("PRAGMA cache_size=-32000;")
    return conn


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


# ==============================================================================
# CRYPTO & PASSWORD HASHING UTILITIES (PBKDF2-HMAC-SHA256)
# ==============================================================================

def hash_password(password: str, iterations: int = 310000) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = stored_hash.split("$")
        if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
            return False
        iterations = int(parts[1])
        salt = bytes.fromhex(parts[2])
        expected_dk = bytes.fromhex(parts[3])
        actual_dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(actual_dk, expected_dk)
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


# ==============================================================================
# DEFAULT SITE CONTENT & SEASONALITY HELPERS
# ==============================================================================

SEASON_PRESETS: Dict[str, Dict[str, str]] = {
    "Круглый год": {"icon": "🌸", "time": "День & Вечер", "timeIcon": "✨"},
    "Весна — Лето": {"icon": "☀️", "time": "Идеально на день", "timeIcon": "☀️"},
    "Осень — Зима": {"icon": "🍂", "time": "Вечер / Особый случай", "timeIcon": "🌙"},
    "Весна — Осень": {"icon": "🌿", "time": "День & Романтический вечер", "timeIcon": "✨"},
    "Зима": {"icon": "❄️", "time": "Морозный день & Вечер", "timeIcon": "❄️"},
    "Лето": {"icon": "🍋", "time": "Лёгкий дневной шлейф", "timeIcon": "☀️"},
}


def infer_lifestyle_meta(item: Dict[str, Any]) -> Dict[str, str]:
    metrics = item.get("metrics") if isinstance(item.get("metrics"), dict) else {}
    family = str(item.get("notesFamily") or "").lower()
    desc = str(item.get("description") or "").lower()
    name = str(item.get("name") or "").lower()
    text = f"{family} {desc} {name}"

    season = "Круглый год"
    season_icon = "🌸"
    time_of_day = "День & Вечер"
    time_icon = "✨"
    mood = "Изысканный нишевый стиль"

    if any(k in text for k in ("citrus", "цитрус", "бергамот", "лимон", "морск", "акватич", "fresh", "свеж", "лайм", "мята", "грейпфрут")):
        season = "Весна — Лето"
        season_icon = "☀️"
        time_of_day = "Идеально на день"
        time_icon = "☀️"
        mood = "Освежающий, энергичный, искрящийся"
    elif any(k in text for k in ("oriental", "gourmand", "восток", "ваниль", "табак", "кожа", "уд", "прян", "смол", "шоколад", "кофе", "амбр", "вишн")):
        season = "Осень — Зима"
        season_icon = "🍂"
        time_of_day = "Вечер / Особый случай"
        time_icon = "🌙"
        mood = "Глубокий, согревающий, статусный"
    elif any(k in text for k in ("floral", "цвет", "роза", "пион", "жасмин", "тубероз", "ландыш", "ирис")):
        season = "Весна — Осень"
        season_icon = "🌿"
        time_of_day = "День & Романтический вечер"
        time_icon = "✨"
        mood = "Утонченный, женственный, летящий"
    elif any(k in text for k in ("woody", "древ", "кедр", "сандал", "ветивер", "пачули", "мускус")):
        season = "Круглый год"
        season_icon = "🌲"
        time_of_day = "Деловой день & Вечер"
        time_icon = "💼"
        mood = "Благородный, сдержанный, стойкий"

    explicit_season = item.get("season") or metrics.get("season")
    if explicit_season and str(explicit_season).strip():
        season = str(explicit_season).strip()
        preset = SEASON_PRESETS.get(season)
        if preset:
            season_icon = item.get("seasonIcon") or metrics.get("seasonIcon") or preset["icon"]
            time_of_day = item.get("timeOfDay") or metrics.get("timeOfDay") or preset["time"]
            time_icon = item.get("timeIcon") or metrics.get("timeIcon") or preset["timeIcon"]

    if item.get("seasonIcon") or metrics.get("seasonIcon"):
        season_icon = item.get("seasonIcon") or metrics.get("seasonIcon")
    if item.get("timeOfDay") or metrics.get("timeOfDay"):
        time_of_day = item.get("timeOfDay") or metrics.get("timeOfDay")
    if item.get("timeIcon") or metrics.get("timeIcon"):
        time_icon = item.get("timeIcon") or metrics.get("timeIcon")
    if item.get("mood") or metrics.get("vibe"):
        mood = item.get("mood") or metrics.get("vibe")

    return {
        "season": season,
        "seasonIcon": season_icon,
        "timeOfDay": time_of_day,
        "timeIcon": time_icon,
        "mood": mood,
    }


DEFAULT_SITE_CONTENT: Dict[str, Any] = {
    "brand": {
        "title": "VOLODIUM",
        "subtitle": "Parfum",
        "logo": "assets/images/volodium_favicon.png",
        "favicon": "assets/images/volodium_favicon.png",
        "introEnabled": True,
        "introTitle": "VOLODIUM",
        "introSubtitle": "PARFUM",
    },
    "promoBar": {
        "enabled": True,
        "prefix": "✦ Промокод",
        "highlightCode": "СТАРТ",
        "suffix": "— скидка 10% на ваш первый заказ",
        "buttonText": "Применить в корзине",
    },
    "hero": {
        "eyebrow": "VOLODIUM PARFUM",
        "badge": "VOLODIUM PARFUM",
        "title": "Парфюмерия —\nэто больше,\nчем аромат",
        "titleLine": "Парфюмерия —\nэто больше,\nчем аромат",
        "titleAccent": "",
        "description": "Оригинальная нишевая парфюмерия от миниатюры (распив) 3 мл до полноценного флакона (под заказ напрямую от поставщиков).\nВладимир делится личной парфюмерной коллекцией, чтобы показать вам многогранный мир ароматов.",
        "ctaCatalogText": "Каталог ароматов",
        "ctaQuizText": "Подобрать аромат",
        "boxImage": "assets/images/volodium_box_stones.jpg",
        "stats": [
            {"value": "1 200+", "label": "Довольных клиентов"},
            {"value": "500+", "label": "Редких ароматов"},
            {"value": "7+ лет", "label": "Экспертизы & байерства"},
            {"value": "100%", "label": "Строго оригинал"},
        ],
    },
    "consultation": {
        "onlineTitle": "Подбор по парфюмерной анкете",
        "onlineSub": "Персональный разбор ольфакторного профиля за 1 минуту",
        "onlinePrice": "0 ₽",
        "onlineNote": "",
        "onlineImage": "assets/img/consultation/consult_online_flacons.jpg",
        "offlineTitle": "Личная встреча в Москве",
        "offlineSub": "Индивидуальный разбор гардероба с чемоданом на 150+ ароматов",
        "offlinePrice": "5 000 ₽",
        "offlineNote": "45–60 минут примерное время подбора",
        "offlineImage": "assets/img/consultation/consult_offline_suitcase_enhanced.jpg",
    },
    "commerce": {
        "minOrderThreshold": 3500,
        "freeDeliveryThreshold": 5000,
        "promoCodes": [
            {"code": "СТАРТ", "discountPercent": 10, "active": True, "label": "Скидка 10% на первый заказ"},
            {"code": "START", "discountPercent": 10, "active": True, "label": "Скидка 10% (LAT)"},
            {"code": "МАМА", "discountPercent": 0, "active": True, "label": "Дополнительный бокс в подарок"},
            {"code": "MAMA", "discountPercent": 0, "active": True, "label": "Дополнительный бокс в подарок"},
            {"code": "VOLODIUM", "discountPercent": 15, "active": True, "label": "Клубная скидка 15%"},
            {"code": "VOVA", "discountPercent": 15, "active": True, "label": "Персональная скидка 15%"},
        ],
    },
    "contacts": {
        "telegramHandle": "volodiumparfum",
        "channelHandle": "vatsiik",
        "whatsappPhone": "79094442617",
        "whatsappDisplay": "+7 (909) 444-26-17",
        "vkUrl": "https://vk.ru/volodya_v_v",
        "vkDisplay": "vk.ru/volodya_v_v",
        "address": "Москва, ул. Автозаводская 23к7",
        "hours": "Ежедневно 10:00 — 22:00 МСК",
        "legalName": "ИП Вацик Владимир Владимирович",
        "inn": "230408543715",
        "ogrnip": "324774600123456",
        "email": "order@volodium-parfum.ru",
    },
    "reviews": [
        {
            "id": 1,
            "name": "Юлианна",
            "city": "Telegram отзыв",
            "tag": "Подбор вслепую",
            "text": "«Владимир, спасибо огромное за подбор! Заказывала практически вслепую и переживала, но попадание в точку! Особенно Wavechild — любовь с первого пшика. Видно, что стараешься подобрать под человека, а не просто продать. Упаковка с фирменным посланием — отдельный вайб!»",
            "image": "assets/img/reviews/review_box_open_motto.jpg",
            "objectPosition": "center 65%",
        },
        {
            "id": 2,
            "name": "Екатерина",
            "city": "Telegram отзыв",
            "tag": "Подарочный бокс",
            "text": "«Володя, это восторг! Заказывала подарочный бокс — оформление превзошло все ожидания! Черная лента, фирменная сургучная печать с монограммой, всё до мельчайших деталей продумано. Распаковывать было отдельным эстетическим удовольствием, а ароматы внутри подобраны с первого раза в десятку ❤️»",
            "image": "assets/img/reviews/review_box_wax_ribbon.jpg",
            "objectPosition": "center 50%",
        },
        {
            "id": 3,
            "name": "Анастасия",
            "city": "Telegram отзыв",
            "tag": "Boss Unlimited & Сет",
            "text": "«В общем! Большое тебе спасибо за парфюм и твой подход 🙏🏻 От заказа до его получения мы остались под впечатлением! Быстрая отправка, аккуратная красивая упаковка, молодой человек в восторге, Boss Unlimited — его любимый парфюм и он теперь снова каждый день им пользуется! Обязательно буду обращаться еще! Спасибо за твой труд и твой подход к работе 🫶🏻»",
            "image": "assets/img/reviews/review_boss_unlimited.jpg",
            "objectPosition": "center 45%",
        },
        {
            "id": 4,
            "name": "Никита",
            "city": "Личная встреча / Telegram",
            "tag": "Личный подбор",
            "text": "«Все прошло просто супер! Встретились, открыли огромный чемодан и нашли сразу 6 новых топовых ароматов для меня. Честно, я в полном восторге, обожаю твою работу — ты настоящий профи и эксперт! Теперь за парфюмом только к тебе 🔥»",
            "image": "assets/img/reviews/review_nikita_consult.jpg",
            "objectPosition": "center 20%",
        },
        {
            "id": 5,
            "name": "Kirill Belov",
            "city": "Telegram отзыв",
            "tag": "Аромабокс",
            "text": "«Аромабокс приехал, всё дошло в идеальном состоянии — упаковано с душой и вниманием к деталям. Спасибо за атмосферу, которую создаёшь! Парфюмы с порога заявили о себе — всё в моём духе. Рад, что выбрал тебя! Отдельное спасибо за секретный ништячок Althair!»",
            "image": "assets/img/reviews/review_kirill_box.jpg",
            "objectPosition": "center 30%",
        },
        {
            "id": 6,
            "name": "Максим",
            "city": "Telegram отзыв",
            "tag": "Распаковка & Подарки",
            "text": "«Привет! Все получил, да еще и 2 подарочка 🔥 Ультра доволен, есть как культовые ароматы по типу Альтаира, Ангела, так и варианты на попробовать. От души еще раз, спасибо! ♥️»",
            "image": "",
            "objectPosition": "center 65%",
        },
        {
            "id": 7,
            "name": "Ксения",
            "city": "Telegram отзыв",
            "tag": "Парфюмерный гардероб",
            "text": "«Вова, спасибо тебе! Вспоминаю, как впервые попала на консультацию, думая, что мне мало что интересно. А потом провела инвентаризацию: это настоящее исследование себя через мир ароматов и поиск своего образа. Спасибо за это путешествие!»",
            "image": "",
            "objectPosition": "center 30%",
        },
    ],
}


# ==============================================================================
# SCHEMA & INITIALIZATION
# ==============================================================================

def _parse_js_array(src: str, varname: str) -> List[Dict[str, Any]]:
    m = re.search(rf"(?:const|let|var)\s+{varname}\s*=\s*(\[[\s\S]*?\])\s*;", src)
    if not m:
        return []
    raw = re.sub(r",\s*([}\]])", r"\1", m.group(1))
    return json.loads(raw)


def init_db():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA synchronous=NORMAL;")

        # 1. Perfumes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS perfumes (
            id TEXT PRIMARY KEY,
            uid TEXT,
            brand TEXT NOT NULL DEFAULT '',
            name TEXT NOT NULL,
            full_title TEXT DEFAULT '',
            gender TEXT DEFAULT 'unisex',
            category TEXT DEFAULT 'perfume',
            notes_family TEXT DEFAULT '',
            image TEXT DEFAULT '',
            object_position TEXT DEFAULT 'center center',
            badge TEXT DEFAULT '',
            subtitle TEXT DEFAULT '',
            bottle_size TEXT DEFAULT '',
            description TEXT DEFAULT '',
            season TEXT DEFAULT 'Круглый год',
            season_icon TEXT DEFAULT '🌸',
            time_of_day TEXT DEFAULT 'День & Вечер',
            time_icon TEXT DEFAULT '✨',
            mood TEXT DEFAULT 'Изысканный нишевый стиль',
            longevity TEXT DEFAULT 'До 12 часов',
            sillage TEXT DEFAULT 'Выразительный',
            prices_json TEXT NOT NULL DEFAULT '{}',
            pyramid_json TEXT DEFAULT '{}',
            metrics_json TEXT DEFAULT '{}',
            url TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1,
            updated_at REAL DEFAULT 0
        )
        """)

        # 2. Aroma Boxes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS aromaboxes (
            id TEXT PRIMARY KEY,
            uid TEXT,
            name TEXT NOT NULL,
            category TEXT DEFAULT 'box',
            gender TEXT DEFAULT 'unisex',
            gender_label TEXT DEFAULT 'Унисекс',
            badge TEXT DEFAULT '',
            image TEXT DEFAULT '',
            cdn_image TEXT DEFAULT '',
            object_position TEXT DEFAULT 'center center',
            prices_json TEXT NOT NULL DEFAULT '{}',
            old_prices_json TEXT NOT NULL DEFAULT '{}',
            short_subtitle TEXT DEFAULT '',
            perfumes_json TEXT NOT NULL DEFAULT '[]',
            full_description TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1,
            updated_at REAL DEFAULT 0
        )
        """)

        # 3. Secret Boxes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS secret_boxes (
            id TEXT PRIMARY KEY,
            uid TEXT,
            level TEXT NOT NULL,
            name TEXT NOT NULL,
            title TEXT DEFAULT '',
            subtitle TEXT DEFAULT '',
            price INTEGER NOT NULL DEFAULT 4900,
            old_price INTEGER DEFAULT 0,
            image TEXT DEFAULT '',
            cdn_image TEXT DEFAULT '',
            object_position TEXT DEFAULT 'center center',
            description TEXT DEFAULT '',
            badge TEXT DEFAULT '',
            features_json TEXT DEFAULT '[]',
            is_hit INTEGER DEFAULT 0,
            sort_order INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1,
            updated_at REAL DEFAULT 0
        )
        """)

        # 4. Site Settings (site_content, password_hash, tokens, etc.)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS site_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at REAL DEFAULT 0
        )
        """)

        # 5. Bulk Price Snapshots (1-click Undo)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS price_snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            summary TEXT NOT NULL,
            operator_role TEXT NOT NULL,
            operator_name TEXT NOT NULL,
            scope TEXT NOT NULL,
            percent REAL NOT NULL,
            snapshot_json TEXT NOT NULL,
            restored INTEGER DEFAULT 0,
            created_at TEXT NOT NULL
        )
        """)

        # 6. Audit Logs (local boutique security & change history — NO Telegram)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            operator_role TEXT DEFAULT 'system',
            operator_name TEXT DEFAULT 'Система',
            action TEXT NOT NULL,
            entity_type TEXT DEFAULT '',
            entity_id TEXT DEFAULT '',
            summary TEXT NOT NULL,
            details_json TEXT DEFAULT '{}',
            ip TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
        """)

        # 7. Admin Sessions (token_hash only, bound to role)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS admin_sessions (
            token_hash TEXT PRIMARY KEY,
            operator_role TEXT NOT NULL,
            operator_name TEXT NOT NULL,
            ip TEXT DEFAULT '',
            user_agent TEXT DEFAULT '',
            expires_at REAL NOT NULL,
            created_at REAL NOT NULL
        )
        """)

        # 8. Rate Limits (persistent anti-bruteforce & anti-enumeration)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS rate_limits (
            key TEXT PRIMARY KEY,
            fails INTEGER DEFAULT 0,
            lockout_until REAL DEFAULT 0,
            updated_at REAL DEFAULT 0
        )
        """)

        # 9. Customers (Clients & CRM)
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL COLLATE NOCASE,
            name TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            discount_used INTEGER DEFAULT 0,
            created_at REAL NOT NULL,
            last_login_at REAL DEFAULT 0
        )
        """)

        # 10. Customer Auth OTP Codes
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS customer_auth_codes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL COLLATE NOCASE,
            code_hash TEXT NOT NULL,
            attempts INTEGER DEFAULT 0,
            expires_at REAL NOT NULL,
            created_at REAL NOT NULL
        )
        """)

        # 11. Customer Sessions
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS customer_sessions (
            token_hash TEXT PRIMARY KEY,
            customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
            ip TEXT DEFAULT '',
            user_agent TEXT DEFAULT '',
            expires_at REAL NOT NULL,
            created_at REAL NOT NULL
        )
        """)

        # 12. Orders
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number TEXT UNIQUE NOT NULL,
            customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
            customer_email TEXT NOT NULL COLLATE NOCASE,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            messenger TEXT DEFAULT 'Telegram',
            delivery_type TEXT DEFAULT '',
            delivery_address TEXT DEFAULT '',
            comment TEXT DEFAULT '',
            items_json TEXT NOT NULL,
            items_count INTEGER DEFAULT 1,
            subtotal INTEGER NOT NULL,
            discount_amount INTEGER DEFAULT 0,
            promo_code TEXT DEFAULT '',
            total_price INTEGER NOT NULL,
            status TEXT DEFAULT 'new',
            created_at REAL NOT NULL
        )
        """)

        cursor.execute("CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_customer_sessions_token ON customer_sessions(token_hash);")

        conn.commit()

        # Seed Catalog if empty
        cursor.execute("SELECT COUNT(*) FROM perfumes")
        if cursor.fetchone()[0] == 0:
            seed_initial_catalog(cursor)
            conn.commit()

        # Seed Site Content if not set
        cursor.execute("SELECT value FROM site_settings WHERE key = 'site_content'")
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
                ("site_content", json.dumps(DEFAULT_SITE_CONTENT, ensure_ascii=False), time.time()),
            )
            conn.commit()

        # Seed Admin Password Hash if not set (from .env or fallback CSPRNG)
        cursor.execute("SELECT value FROM site_settings WHERE key = 'admin_password_hash'")
        if not cursor.fetchone():
            initial_pass = os.environ.get("VP_ADMIN_PASSWORD", "").strip()
            if not initial_pass or initial_pass == "CHANGE_ME_STRONG_PASSWORD":
                initial_pass = "Volodium!Atelier2026#"
            cursor.execute(
                "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
                ("admin_password_hash", hash_password(initial_pass), time.time()),
            )
            conn.commit()

        # Seed Dual Gateway Tokens if not in DB (synced initially from .env)
        _ensure_gateway_tokens(cursor)
        conn.commit()

        # Ensure analog category is set for clone / dupe fragrances
        _ensure_analog_categories(cursor)
        conn.commit()


ANALOG_PERFUME_IDS = (
    "vp-580504102842", "vp-712050604863", "vp-691614364143",
    "vp-628965627023", "vp-821724811243", "vp-617975838433", "vp-701438056923",
    "vp-186855034313", "vp-278040044553", "vp-788779700383", "vp-936867566983",
    "vp-996317922373", "vp-108899118713", "vp-557884131193", "vp-330909733173",
    "vp-726238053613", "vp-322799266663", "vp-922480490863", "vp-466447289153",
    "vp-538915269073", "vp-998703134163", "vp-831548517373", "vp-706020708063",
    "vp-129923921213", "vp-115205234663", "vp-311081379343", "vp-416843091913",
    "vp-388748921403",
)


def _ensure_analog_categories(cursor: sqlite3.Cursor):
    placeholders = ",".join("?" for _ in ANALOG_PERFUME_IDS)
    cursor.execute(
        f"UPDATE perfumes SET category = 'analog' WHERE id IN ({placeholders}) AND category != 'analog'",
        ANALOG_PERFUME_IDS,
    )
    cursor.execute(
        "UPDATE perfumes SET category = 'analog' WHERE LOWER(description) LIKE '%дюп%' AND category != 'analog'"
    )


def _ensure_gateway_tokens(cursor: sqlite3.Cursor):
    for setting_key, env_key, prefix in [
        ("gateway_token_owner", "VP_GATEWAY_TOKEN_OWNER", "vp_vova_"),
        ("gateway_token_assistant", "VP_GATEWAY_TOKEN_ASSISTANT", "vp_help_"),
        ("gateway_token_dev", "VP_GATEWAY_TOKEN_DEV", "vp_ilya_"),
    ]:
        cursor.execute("SELECT value FROM site_settings WHERE key = ?", (setting_key,))
        row = cursor.fetchone()
        env_val = os.environ.get(env_key, "").strip()
        if not row:
            token_val = env_val if (env_val and not env_val.startswith("CHANGE_ME")) else (prefix + secrets.token_urlsafe(24))
            cursor.execute(
                "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
                (setting_key, token_val, time.time()),
            )


def seed_initial_catalog(cursor: sqlite3.Cursor):
    if not os.path.exists(PERFUMES_JS_PATH):
        return
    with open(PERFUMES_JS_PATH, "r", encoding="utf-8") as f:
        src = f.read()

    perfumes = _parse_js_array(src, "PERFUMES_DATA")
    boxes = _parse_js_array(src, "AROMA_BOXES_DATA")
    secrets_list = _parse_js_array(src, "SECRET_BOXES_DATA")
    now = time.time()

    # Ensure box duplicates are filtered cleanly
    box_uids = {str(b.get("uid", "")) for b in boxes} | {str(s.get("uid", "")) for s in secrets_list}

    idx = 0
    for item in perfumes:
        uid = str(item.get("uid", ""))
        prices = item.get("prices") or {}
        if uid in box_uids or bool(set(prices.keys()) & {"53ml", "55ml", "510ml"}):
            continue
        idx += 1
        life = infer_lifestyle_meta(item)
        metrics = dict(item.get("metrics") or {})
        metrics.setdefault("season", life["season"])
        metrics.setdefault("seasonIcon", life["seasonIcon"])
        metrics.setdefault("timeOfDay", life["timeOfDay"])
        metrics.setdefault("timeIcon", life["timeIcon"])
        metrics.setdefault("vibe", life["mood"])
        longevity = str(metrics.get("longevity") or "До 12 часов")
        sillage = str(metrics.get("sillage") or "Выразительный")
        metrics["longevity"] = longevity
        metrics["sillage"] = sillage

        cursor.execute(
            """
            INSERT OR REPLACE INTO perfumes (
                id, uid, brand, name, full_title, gender, category, notes_family,
                image, object_position, badge, subtitle, bottle_size, description,
                season, season_icon, time_of_day, time_icon, mood, longevity, sillage,
                prices_json, pyramid_json, metrics_json, url, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item["id"],
                uid,
                item.get("brand", ""),
                item.get("name", ""),
                item.get("fullTitle", ""),
                item.get("gender", "unisex"),
                item.get("category", "perfume"),
                item.get("notesFamily", ""),
                item.get("image", ""),
                item.get("objectPosition", "center center"),
                item.get("badge", ""),
                item.get("subtitle", ""),
                item.get("bottleSize", ""),
                item.get("description", ""),
                life["season"],
                life["seasonIcon"],
                life["timeOfDay"],
                life["timeIcon"],
                life["mood"],
                longevity,
                sillage,
                json.dumps(prices, ensure_ascii=False),
                json.dumps(item.get("pyramid") or {}, ensure_ascii=False),
                json.dumps(metrics, ensure_ascii=False),
                item.get("url", ""),
                idx,
                1,
                now,
            ),
        )

    for b_idx, box in enumerate(boxes, start=1):
        cursor.execute(
            """
            INSERT OR REPLACE INTO aromaboxes (
                id, uid, name, category, gender, gender_label, badge,
                image, cdn_image, object_position, prices_json, old_prices_json,
                short_subtitle, perfumes_json, full_description, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                box["id"],
                str(box.get("uid", "")),
                box.get("name", ""),
                box.get("category", "box"),
                box.get("gender", "unisex"),
                box.get("genderLabel", "Унисекс"),
                box.get("badge", ""),
                box.get("image", ""),
                box.get("cdnImage", ""),
                box.get("objectPosition", "center center"),
                json.dumps(box.get("prices") or {}, ensure_ascii=False),
                json.dumps(box.get("oldPrices") or {}, ensure_ascii=False),
                box.get("shortSubtitle", ""),
                json.dumps(box.get("perfumes") or [], ensure_ascii=False),
                box.get("fullDescription", ""),
                b_idx,
                1,
                now,
            ),
        )

    default_sb_meta = {
        "secret-исследователь": {
            "subtitle": "3–5 нишевых ароматов под ваш запрос",
            "features": [
                "3–5 нишевых ароматов",
                "Индивидуальный подбор по вашей анкете",
                "Фирменная подарочная упаковка",
            ],
            "is_hit": 0,
        },
        "secret-коллекционер": {
            "subtitle": "5–8 нишевых ароматов (точно есть позиция 10 мл)",
            "features": [
                "5–8 редких композиций (включая позицию 10 мл)",
                "Расширенная персональная консультация Владимира Вацика",
                "Бесплатная доставка СДЭК по РФ",
            ],
            "is_hit": 1,
        },
        "secret-одержимость": {
            "subtitle": "8–10 редких композиций + подарки от Владимира Вацика",
            "features": [
                "8–10 неизбитых нишевых ароматов",
                "Секретные подарки от Владимира Вацика",
                "Диффузор для интерьера и персональный подбор ароматов",
            ],
            "is_hit": 0,
        },
    }

    for s_idx, sb in enumerate(secrets_list, start=1):
        meta = default_sb_meta.get(sb["id"], {})
        cursor.execute(
            """
            INSERT OR REPLACE INTO secret_boxes (
                id, uid, level, name, title, subtitle, price, old_price,
                image, cdn_image, object_position, description, badge,
                features_json, is_hit, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sb["id"],
                str(sb.get("uid", "")),
                sb.get("level", ""),
                sb.get("name", ""),
                sb.get("title", ""),
                sb.get("subtitle") or meta.get("subtitle", ""),
                int(sb.get("price", 4900)),
                int(sb.get("oldPrice", 0)),
                sb.get("image", ""),
                sb.get("cdnImage", ""),
                sb.get("objectPosition", "center center"),
                sb.get("description", ""),
                sb.get("badge", ""),
                json.dumps(sb.get("features") or meta.get("features") or [], ensure_ascii=False),
                int(meta.get("is_hit", 0)),
                s_idx,
                1,
                now,
            ),
        )


# ==============================================================================
# ROW SERIALIZERS
# ==============================================================================

def _normalize_pyramid(pyr: Any) -> Dict[str, List[str]]:
    if not isinstance(pyr, dict):
        return {}
    out: Dict[str, List[str]] = {}
    for k in ("top", "heart", "base"):
        val = pyr.get(k)
        if isinstance(val, list):
            items = [str(x).strip() for x in val if str(x).strip()]
        elif isinstance(val, str):
            items = [s.strip() for s in re.split(r"[,·\n]+", val) if s.strip()]
        else:
            items = []
        if items:
            out[k] = items
    return out


def _row_to_perfume(r: sqlite3.Row) -> Dict[str, Any]:
    prices = json.loads(r["prices_json"] or "{}")
    pyramid = _normalize_pyramid(json.loads(r["pyramid_json"] or "{}"))
    metrics = json.loads(r["metrics_json"] or "{}")
    metrics["season"] = r["season"]
    metrics["seasonIcon"] = r["season_icon"]
    metrics["timeOfDay"] = r["time_of_day"]
    metrics["timeIcon"] = r["time_icon"]
    metrics["vibe"] = r["mood"]
    metrics["longevity"] = r["longevity"]
    metrics["sillage"] = r["sillage"]

    item = {
        "id": r["id"],
        "uid": int(r["uid"]) if (r["uid"] and str(r["uid"]).isdigit()) else r["uid"],
        "brand": r["brand"],
        "name": r["name"],
        "fullTitle": r["full_title"],
        "gender": r["gender"],
        "category": r["category"] or "perfume",
        "notesFamily": r["notes_family"],
        "image": r["image"],
        "objectPosition": r["object_position"] or "center center",
        "badge": r["badge"],
        "subtitle": r["subtitle"],
        "bottleSize": r["bottle_size"],
        "description": r["description"],
        "season": r["season"],
        "seasonIcon": r["season_icon"],
        "timeOfDay": r["time_of_day"],
        "timeIcon": r["time_icon"],
        "mood": r["mood"],
        "prices": prices,
        "metrics": metrics,
        "url": r["url"],
        "sortOrder": r["sort_order"],
        "isActive": bool(r["is_active"]),
    }
    if pyramid and any(pyramid.get(k) for k in ("top", "heart", "base")):
        item["pyramid"] = pyramid
    return item


def _row_to_aromabox(r: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": r["id"],
        "uid": int(r["uid"]) if (r["uid"] and str(r["uid"]).isdigit()) else r["uid"],
        "name": r["name"],
        "category": r["category"] or "box",
        "gender": r["gender"],
        "genderLabel": r["gender_label"],
        "badge": r["badge"],
        "image": r["image"],
        "cdnImage": r["cdn_image"],
        "objectPosition": r["object_position"] or "center center",
        "prices": json.loads(r["prices_json"] or "{}"),
        "oldPrices": json.loads(r["old_prices_json"] or "{}"),
        "shortSubtitle": r["short_subtitle"],
        "perfumes": json.loads(r["perfumes_json"] or "[]"),
        "fullDescription": r["full_description"],
        "sortOrder": r["sort_order"],
        "isActive": bool(r["is_active"]),
    }


def _row_to_secret_box(r: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": r["id"],
        "uid": int(r["uid"]) if (r["uid"] and str(r["uid"]).isdigit()) else r["uid"],
        "level": r["level"],
        "name": r["name"],
        "title": r["title"] or r["name"],
        "subtitle": r["subtitle"],
        "price": r["price"],
        "oldPrice": r["old_price"],
        "image": r["image"],
        "cdnImage": r["cdn_image"],
        "objectPosition": r["object_position"] or "center center",
        "description": r["description"],
        "badge": r["badge"],
        "features": json.loads(r["features_json"] or "[]"),
        "isHit": bool(r["is_hit"]),
        "sortOrder": r["sort_order"],
        "isActive": bool(r["is_active"]),
    }


# ==============================================================================
# CATALOG CRUD
# ==============================================================================

def get_all_perfumes(active_only: bool = False) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        q = "SELECT * FROM perfumes"
        if active_only:
            q += " WHERE is_active = 1"
        q += " ORDER BY sort_order ASC, rowid ASC"
        cur.execute(q)
        rows = [_row_to_perfume(r) for r in cur.fetchall()]
        return rows


def get_perfume(perfume_id: str) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM perfumes WHERE id = ?", (perfume_id,))
        row = cur.fetchone()
        return _row_to_perfume(row) if row else None


def upsert_perfume(item: Dict[str, Any]) -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        now = time.time()

        pid = item.get("id") or f"vp-{secrets.token_hex(6)}"
        item["id"] = pid
        metrics = dict(item.get("metrics") or {})
        season = (item.get("season") or metrics.get("season") or "Круглый год").strip()
        preset = SEASON_PRESETS.get(season, SEASON_PRESETS["Круглый год"])
        season_icon = item.get("seasonIcon") or metrics.get("seasonIcon") or preset["icon"]
        time_of_day = item.get("timeOfDay") or metrics.get("timeOfDay") or preset["time"]
        time_icon = item.get("timeIcon") or metrics.get("timeIcon") or preset["timeIcon"]
        mood = item.get("mood") or metrics.get("vibe") or "Изысканный нишевый стиль"
        longevity = item.get("longevity") or metrics.get("longevity") or "До 12 часов"
        sillage = item.get("sillage") or metrics.get("sillage") or "Выразительный"

        metrics.update({
            "season": season,
            "seasonIcon": season_icon,
            "timeOfDay": time_of_day,
            "timeIcon": time_icon,
            "vibe": mood,
            "longevity": longevity,
            "sillage": sillage,
        })

        # Clean prices
        raw_prices = item.get("prices") or {}
        clean_prices: Dict[str, int] = {}
        for k, v in raw_prices.items():
            if v is None or v == "":
                continue
            try:
                num = int(round(float(v)))
                if num > 0:
                    clean_prices[str(k)] = num
            except Exception:
                pass
        if not clean_prices:
            clean_prices = {"3ml": 500, "5ml": 800, "10ml": 1500}

        cur.execute("SELECT sort_order FROM perfumes WHERE id = ?", (pid,))
        existing = cur.fetchone()
        if existing is not None:
            sort_order = int(item.get("sortOrder", existing["sort_order"]))
        else:
            cur.execute("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nxt FROM perfumes")
            sort_order = int(item.get("sortOrder", cur.fetchone()["nxt"]))

        pyramid = _normalize_pyramid(item.get("pyramid"))

        cur.execute(
            """
            INSERT INTO perfumes (
                id, uid, brand, name, full_title, gender, category, notes_family,
                image, object_position, badge, subtitle, bottle_size, description,
                season, season_icon, time_of_day, time_icon, mood, longevity, sillage,
                prices_json, pyramid_json, metrics_json, url, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                uid=excluded.uid, brand=excluded.brand, name=excluded.name, full_title=excluded.full_title,
                gender=excluded.gender, category=excluded.category, notes_family=excluded.notes_family,
                image=excluded.image, object_position=excluded.object_position, badge=excluded.badge,
                subtitle=excluded.subtitle, bottle_size=excluded.bottle_size, description=excluded.description,
                season=excluded.season, season_icon=excluded.season_icon, time_of_day=excluded.time_of_day,
                time_icon=excluded.time_icon, mood=excluded.mood, longevity=excluded.longevity,
                sillage=excluded.sillage, prices_json=excluded.prices_json, pyramid_json=excluded.pyramid_json,
                metrics_json=excluded.metrics_json, url=excluded.url, sort_order=excluded.sort_order,
                is_active=excluded.is_active, updated_at=excluded.updated_at
            """,
            (
                pid,
                str(item.get("uid") or pid),
                item.get("brand", ""),
                item.get("name", ""),
                item.get("fullTitle") or f"{item.get('brand', '')} {item.get('name', '')}".strip(),
                item.get("gender", "unisex"),
                item.get("category", "perfume"),
                item.get("notesFamily", ""),
                item.get("image", ""),
                item.get("objectPosition", "center center"),
                item.get("badge", ""),
                item.get("subtitle", ""),
                item.get("bottleSize", ""),
                item.get("description", ""),
                season,
                season_icon,
                time_of_day,
                time_icon,
                mood,
                longevity,
                sillage,
                json.dumps(clean_prices, ensure_ascii=False),
                json.dumps(pyramid, ensure_ascii=False),
                json.dumps(metrics, ensure_ascii=False),
                item.get("url", ""),
                sort_order,
                1 if item.get("isActive", True) else 0,
                now,
            ),
        )
        conn.commit()
        return get_perfume(pid) or item


def delete_perfume(perfume_id: str) -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM perfumes WHERE id = ?", (perfume_id,))
        ok = cur.rowcount > 0
        conn.commit()
        return ok


def get_all_aromaboxes(active_only: bool = False) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        q = "SELECT * FROM aromaboxes"
        if active_only:
            q += " WHERE is_active = 1"
        q += " ORDER BY sort_order ASC, rowid ASC"
        cur.execute(q)
        rows = [_row_to_aromabox(r) for r in cur.fetchall()]
        return rows


def get_aromabox(box_id: str) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM aromaboxes WHERE id = ?", (box_id,))
        r = cur.fetchone()
        return _row_to_aromabox(r) if r else None


def upsert_aromabox(box: Dict[str, Any]) -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        now = time.time()
        bid = box.get("id") or f"box-{secrets.token_hex(5)}"
        box["id"] = bid

        def _clean_pmap(raw):
            out = {}
            for k, v in (raw or {}).items():
                if v is None or v == "":
                    continue
                try:
                    num = int(round(float(v)))
                    if num > 0:
                        out[str(k)] = num
                except Exception:
                    pass
            return out

        prices = _clean_pmap(box.get("prices")) or {"3ml": 3200, "5ml": 5200, "10ml": 9800}
        old_prices = _clean_pmap(box.get("oldPrices"))

        gender = box.get("gender", "unisex")
        gmap = {"women": "Для нее", "men": "Для него", "unisex": "Унисекс"}
        gender_label = box.get("genderLabel") or gmap.get(gender, "Унисекс")

        cur.execute("SELECT sort_order FROM aromaboxes WHERE id = ?", (bid,))
        ex = cur.fetchone()
        if ex is not None:
            sort_order = int(box.get("sortOrder", ex["sort_order"]))
        else:
            cur.execute("SELECT COALESCE(MAX(sort_order), 0) + 1 AS nxt FROM aromaboxes")
            sort_order = int(box.get("sortOrder", cur.fetchone()["nxt"]))

        cur.execute(
            """
            INSERT INTO aromaboxes (
                id, uid, name, category, gender, gender_label, badge,
                image, cdn_image, object_position, prices_json, old_prices_json,
                short_subtitle, perfumes_json, full_description, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                uid=excluded.uid, name=excluded.name, category=excluded.category,
                gender=excluded.gender, gender_label=excluded.gender_label, badge=excluded.badge,
                image=excluded.image, cdn_image=excluded.cdn_image, object_position=excluded.object_position,
                prices_json=excluded.prices_json, old_prices_json=excluded.old_prices_json,
                short_subtitle=excluded.short_subtitle, perfumes_json=excluded.perfumes_json,
                full_description=excluded.full_description, sort_order=excluded.sort_order,
                is_active=excluded.is_active, updated_at=excluded.updated_at
            """,
            (
                bid,
                str(box.get("uid") or bid),
                box.get("name", ""),
                "box",
                gender,
                gender_label,
                box.get("badge", ""),
                box.get("image", ""),
                box.get("cdnImage") or box.get("image", ""),
                box.get("objectPosition", "center center"),
                json.dumps(prices, ensure_ascii=False),
                json.dumps(old_prices, ensure_ascii=False),
                box.get("shortSubtitle", ""),
                json.dumps(box.get("perfumes") or [], ensure_ascii=False),
                box.get("fullDescription", ""),
                sort_order,
                1 if box.get("isActive", True) else 0,
                now,
            ),
        )
        conn.commit()
        return get_aromabox(bid) or box


def delete_aromabox(box_id: str) -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM aromaboxes WHERE id = ?", (box_id,))
        ok = cur.rowcount > 0
        conn.commit()
        return ok


def get_all_secret_boxes(active_only: bool = False) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        q = "SELECT * FROM secret_boxes"
        if active_only:
            q += " WHERE is_active = 1"
        q += " ORDER BY sort_order ASC, rowid ASC"
        cur.execute(q)
        rows = [_row_to_secret_box(r) for r in cur.fetchall()]
        return rows


def upsert_secret_box(sb: Dict[str, Any]) -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        now = time.time()
        sbid = sb.get("id") or f"secret-{secrets.token_hex(4)}"
        sb["id"] = sbid

        cur.execute("SELECT sort_order FROM secret_boxes WHERE id = ?", (sbid,))
        ex = cur.fetchone()
        sort_order = int(sb.get("sortOrder", ex["sort_order"] if ex else 10))

        cur.execute(
            """
            INSERT INTO secret_boxes (
                id, uid, level, name, title, subtitle, price, old_price,
                image, cdn_image, object_position, description, badge,
                features_json, is_hit, sort_order, is_active, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                level=excluded.level, name=excluded.name, title=excluded.title,
                subtitle=excluded.subtitle, price=excluded.price, old_price=excluded.old_price,
                image=excluded.image, cdn_image=excluded.cdn_image, object_position=excluded.object_position,
                description=excluded.description, badge=excluded.badge,
                features_json=excluded.features_json, is_hit=excluded.is_hit,
                sort_order=excluded.sort_order, is_active=excluded.is_active, updated_at=excluded.updated_at
            """,
            (
                sbid,
                str(sb.get("uid") or sbid),
                sb.get("level", ""),
                sb.get("name") or f"Секретный бокс «{sb.get('level', '')}»",
                sb.get("title") or sb.get("name", ""),
                sb.get("subtitle", ""),
                max(100, int(round(float(sb.get("price", 4900))))),
                max(0, int(round(float(sb.get("oldPrice", 0))))),
                sb.get("image", ""),
                sb.get("cdnImage") or sb.get("image", ""),
                sb.get("objectPosition", "center center"),
                sb.get("description", ""),
                sb.get("badge", ""),
                json.dumps(sb.get("features") or [], ensure_ascii=False),
                1 if sb.get("isHit") else 0,
                sort_order,
                1 if sb.get("isActive", True) else 0,
                now,
            ),
        )
        conn.commit()
        items = [x for x in get_all_secret_boxes() if x["id"] == sbid]
        return items[0] if items else sb


# ==============================================================================
# BULK PERCENTAGE PRICE ENGINE + SNAPSHOT ROLLBACK
# ==============================================================================

def _round_price(raw_val: float, step: int) -> int:
    if step <= 1:
        return max(50, int(round(raw_val)))
    return max(50, int(round(raw_val / step) * step))


def bulk_adjust_prices(
    scope: str,
    percent: float,
    round_step: int = 10,
    gender_filter: str = "all",
    season_filter: str = "all",
    brand_filter: str = "",
    apply_to_old_prices: bool = False,
    dry_run: bool = True,
    operator_role: str = "owner",
    operator_name: str = "Admin 1",
) -> Dict[str, Any]:
    """
    Preview or apply +% / -% price adjustments cleanly with automatic Snapshot saving.
    """
    multiplier = 1.0 + (float(percent) / 100.0)
    if multiplier <= 0.05:
        raise ValueError("Скидка не может превышать 95%")

    with get_db() as conn:
        cur = conn.cursor()

        include_perfumes = scope in ("all", "perfumes")
        include_boxes = scope in ("all", "aromaboxes")
        include_secrets = scope in ("all", "secret_boxes")

        previews: List[Dict[str, Any]] = []
        affected_perfumes = 0
        affected_boxes = 0
        affected_secrets = 0

        snapshot_data: Dict[str, Any] = {"perfumes": {}, "aromaboxes": {}, "secret_boxes": {}}
        brand_q = (brand_filter or "").strip().lower()

        perfumes_to_update: List[Tuple[str, Dict[str, int]]] = []
        if include_perfumes:
            cur.execute("SELECT id, brand, name, gender, season, prices_json FROM perfumes ORDER BY sort_order ASC")
            for r in cur.fetchall():
                if gender_filter != "all" and r["gender"] != gender_filter:
                    continue
                if season_filter != "all" and r["season"] != season_filter:
                    continue
                if brand_q and brand_q not in (r["brand"] or "").lower() and brand_q not in (r["name"] or "").lower():
                    continue
                old_prices = json.loads(r["prices_json"] or "{}")
                if not old_prices:
                    continue
                snapshot_data["perfumes"][r["id"]] = old_prices
                new_prices = {k: _round_price(v * multiplier, round_step) for k, v in old_prices.items()}
                perfumes_to_update.append((r["id"], new_prices))
                affected_perfumes += 1
                if len(previews) < 20:
                    first_k = next(iter(old_prices.keys()))
                    previews.append({
                        "id": r["id"],
                        "kind": "Аромат",
                        "title": f"{r['brand']} — {r['name']}".strip(" —"),
                        "sampleKey": first_k,
                        "oldPrice": old_prices[first_k],
                        "newPrice": new_prices[first_k],
                    })

        boxes_to_update: List[Tuple[str, Dict[str, int], Dict[str, int]]] = []
        if include_boxes:
            cur.execute("SELECT id, name, gender, prices_json, old_prices_json FROM aromaboxes ORDER BY sort_order ASC")
            for r in cur.fetchall():
                if gender_filter != "all" and r["gender"] != gender_filter:
                    continue
                old_prices = json.loads(r["prices_json"] or "{}")
                old_old = json.loads(r["old_prices_json"] or "{}")
                snapshot_data["aromaboxes"][r["id"]] = {"prices": old_prices, "oldPrices": old_old}
                new_prices = {k: _round_price(v * multiplier, round_step) for k, v in old_prices.items()}
                new_old = {k: _round_price(v * multiplier, round_step) for k, v in old_old.items()} if apply_to_old_prices else old_old
                boxes_to_update.append((r["id"], new_prices, new_old))
                affected_boxes += 1
                if len(previews) < 20 and old_prices:
                    first_k = next(iter(old_prices.keys()))
                    previews.append({
                        "id": r["id"],
                        "kind": "Аромабокс",
                        "title": r["name"],
                        "sampleKey": first_k,
                        "oldPrice": old_prices[first_k],
                        "newPrice": new_prices[first_k],
                    })

        secrets_to_update: List[Tuple[str, int, int]] = []
        if include_secrets:
            cur.execute("SELECT id, name, price, old_price FROM secret_boxes ORDER BY sort_order ASC")
            for r in cur.fetchall():
                old_p = int(r["price"])
                old_op = int(r["old_price"] or 0)
                snapshot_data["secret_boxes"][r["id"]] = {"price": old_p, "oldPrice": old_op}
                new_p = _round_price(old_p * multiplier, round_step)
                new_op = _round_price(old_op * multiplier, round_step) if (apply_to_old_prices and old_op > 0) else old_op
                secrets_to_update.append((r["id"], new_p, new_op))
                affected_secrets += 1
                if len(previews) < 20:
                    previews.append({
                        "id": r["id"],
                        "kind": "Secret Box",
                        "title": r["name"],
                        "sampleKey": "бокс",
                        "oldPrice": old_p,
                        "newPrice": new_p,
                    })

        snapshot_id = None
        total_affected = affected_perfumes + affected_boxes + affected_secrets

        if not dry_run and total_affected > 0:
            now = time.time()
            sign_str = f"+{percent}%" if percent > 0 else f"{percent}%"
            summary = f"Массовая переоценка {sign_str} (затронуто позиций: {total_affected})"
            created_at = time.strftime("%Y-%m-%d %H:%M:%S")

            cur.execute(
                """
                INSERT INTO price_snapshots (summary, operator_role, operator_name, scope, percent, snapshot_json, restored, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (summary, operator_role, operator_name, scope, float(percent), json.dumps(snapshot_data, ensure_ascii=False), created_at),
            )
            snapshot_id = cur.lastrowid

            for pid, new_p in perfumes_to_update:
                cur.execute("UPDATE perfumes SET prices_json = ?, updated_at = ? WHERE id = ?", (json.dumps(new_p, ensure_ascii=False), now, pid))
            for bid, new_p, new_old in boxes_to_update:
                cur.execute(
                    "UPDATE aromaboxes SET prices_json = ?, old_prices_json = ?, updated_at = ? WHERE id = ?",
                    (json.dumps(new_p, ensure_ascii=False), json.dumps(new_old, ensure_ascii=False), now, bid),
                )
            for sbid, new_p, new_op in secrets_to_update:
                cur.execute(
                    "UPDATE secret_boxes SET price = ?, old_price = ?, updated_at = ? WHERE id = ?",
                    (new_p, new_op, now, sbid),
                )
            conn.commit()

        return {
            "dryRun": dry_run,
            "percent": float(percent),
            "roundStep": int(round_step),
            "affectedPerfumes": affected_perfumes,
            "affectedBoxes": affected_boxes,
            "affectedSecrets": affected_secrets,
            "totalAffected": total_affected,
            "previews": previews,
            "snapshotId": snapshot_id,
        }


def get_price_snapshots(limit: int = 10) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT id, summary, operator_role, operator_name, scope, percent, restored, created_at FROM price_snapshots ORDER BY id DESC LIMIT ?",
            (limit,),
        )
        rows = [dict(r) for r in cur.fetchall()]
        return rows


def rollback_price_snapshot(snapshot_id: int) -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM price_snapshots WHERE id = ?", (snapshot_id,))
        row = cur.fetchone()
        if not row:
            raise ValueError("Снимок цен не найден")
        snap = json.loads(row["snapshot_json"] or "{}")
        now = time.time()
        restored_count = 0

        for pid, pmap in snap.get("perfumes", {}).items():
            cur.execute("UPDATE perfumes SET prices_json = ?, updated_at = ? WHERE id = ?", (json.dumps(pmap, ensure_ascii=False), now, pid))
            restored_count += cur.rowcount

        for bid, bobj in snap.get("aromaboxes", {}).items():
            cur.execute(
                "UPDATE aromaboxes SET prices_json = ?, old_prices_json = ?, updated_at = ? WHERE id = ?",
                (json.dumps(bobj.get("prices", {}), ensure_ascii=False), json.dumps(bobj.get("oldPrices", {}), ensure_ascii=False), now, bid),
            )
            restored_count += cur.rowcount

        for sbid, sobj in snap.get("secret_boxes", {}).items():
            cur.execute(
                "UPDATE secret_boxes SET price = ?, old_price = ?, updated_at = ? WHERE id = ?",
                (int(sobj.get("price", 4900)), int(sobj.get("oldPrice", 0)), now, sbid),
            )
            restored_count += cur.rowcount

        cur.execute("UPDATE price_snapshots SET restored = 1 WHERE id = ?", (snapshot_id,))
        conn.commit()
        return {"snapshotId": snapshot_id, "restoredCount": restored_count, "summary": row["summary"]}


# ==============================================================================
# SETTINGS, SECURITY & SESSIONS
# ==============================================================================

def get_setting(key: str, default: Optional[str] = None) -> Optional[str]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT value FROM site_settings WHERE key = ?", (key,))
        row = cur.fetchone()
        return row["value"] if row else default


def set_setting(key: str, value: str):
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (key, value, time.time()),
        )
        conn.commit()


def _deep_merge(base: Dict[str, Any], patch: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(base)
    for k, v in (patch or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def get_site_content() -> Dict[str, Any]:
    raw = get_setting("site_content")
    if not raw:
        return json.loads(json.dumps(DEFAULT_SITE_CONTENT))
    try:
        saved = json.loads(raw)
        return _deep_merge(DEFAULT_SITE_CONTENT, saved)
    except Exception:
        return json.loads(json.dumps(DEFAULT_SITE_CONTENT))


def save_site_content(content: Dict[str, Any]) -> Dict[str, Any]:
    merged = _deep_merge(DEFAULT_SITE_CONTENT, content)
    set_setting("site_content", json.dumps(merged, ensure_ascii=False))
    return merged


def get_gateway_tokens() -> Dict[str, str]:
    owner = get_setting("gateway_token_owner") or os.environ.get("VP_GATEWAY_TOKEN_OWNER", "")
    assistant = get_setting("gateway_token_assistant") or os.environ.get("VP_GATEWAY_TOKEN_ASSISTANT", "")
    dev = get_setting("gateway_token_dev") or os.environ.get("VP_GATEWAY_TOKEN_DEV", "")
    return {"owner": owner, "assistant": assistant, "dev": dev}


def resolve_gateway_token_role(candidate: str) -> Optional[Tuple[str, str]]:
    if not candidate or len(candidate) < 16:
        return None
    tokens = get_gateway_tokens()
    if tokens.get("dev") and hmac.compare_digest(candidate, tokens["dev"]):
        return ("owner", "Илья")
    if tokens["owner"] and hmac.compare_digest(candidate, tokens["owner"]):
        return ("owner", "Admin 1")
    if tokens["assistant"] and hmac.compare_digest(candidate, tokens["assistant"]):
        return ("assistant", "Admin 2")
    return None


def rotate_gateway_token(role: str) -> str:
    if role == "owner":
        new_tok = "vp_vova_" + secrets.token_urlsafe(24)
        set_setting("gateway_token_owner", new_tok)
    elif role == "assistant":
        new_tok = "vp_help_" + secrets.token_urlsafe(24)
        set_setting("gateway_token_assistant", new_tok)
    elif role == "dev":
        new_tok = "vp_ilya_" + secrets.token_urlsafe(24)
        set_setting("gateway_token_dev", new_tok)
    else:
        raise ValueError("Неизвестная роль токена")
    # Invalidate sessions bound to rotated role
    with get_db() as conn:
        conn.execute("DELETE FROM admin_sessions WHERE operator_role = ?", (role,))
        conn.commit()
        return new_tok


def verify_admin_password(password: str) -> bool:
    stored = get_setting("admin_password_hash")
    if not stored:
        return False
    return verify_password(password, stored)


def update_admin_password(new_password: str):
    set_setting("admin_password_hash", hash_password(new_password))


# --- Sessions ---
def create_admin_session(operator_role: str, operator_name: str, ip: str = "", user_agent: str = "", ttl_seconds: int = 43200) -> str:
    raw_token = secrets.token_urlsafe(32)
    thash = hash_token(raw_token)
    now = time.time()
    with get_db() as conn:
        conn.execute("DELETE FROM admin_sessions WHERE expires_at < ?", (now,))
        conn.execute(
            """
            INSERT INTO admin_sessions (token_hash, operator_role, operator_name, ip, user_agent, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (thash, operator_role, operator_name, ip, user_agent[:180], now + ttl_seconds, now),
        )
        conn.commit()
        return raw_token


def get_admin_session(raw_token: str) -> Optional[Dict[str, Any]]:
    if not raw_token or len(raw_token) < 20:
        return None
    thash = hash_token(raw_token)
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT operator_role, operator_name, ip, expires_at, created_at FROM admin_sessions WHERE token_hash = ?",
            (thash,),
        )
        row = cur.fetchone()
        if not row:
            return None
        if float(row["expires_at"]) < now:
            conn.execute("DELETE FROM admin_sessions WHERE token_hash = ?", (thash,))
            conn.commit()
            return None
        return dict(row)


def revoke_admin_session(raw_token: str):
    if not raw_token:
        return
    with get_db() as conn:
        conn.execute("DELETE FROM admin_sessions WHERE token_hash = ?", (hash_token(raw_token),))
        conn.commit()


def revoke_all_sessions():
    with get_db() as conn:
        conn.execute("DELETE FROM admin_sessions")
        conn.commit()


    # --- Persistent Rate Limits ---
def check_rate_limit(key: str) -> Tuple[bool, int]:
    """Returns (is_locked, remaining_seconds)."""
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT fails, lockout_until FROM rate_limits WHERE key = ?", (key,))
        row = cur.fetchone()
        if not row:
            return False, 0
        if row["lockout_until"] > now:
            return True, max(1, int(row["lockout_until"] - now))
        if row["lockout_until"] > 0 and row["lockout_until"] <= now:
            conn.execute("DELETE FROM rate_limits WHERE key = ?", (key,))
            conn.commit()
        return False, 0


def record_rate_limit_fail(key: str, max_fails: int, lockout_minutes: int) -> Tuple[int, int]:
    """Returns (current_fails, lockout_seconds)."""
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT fails, updated_at FROM rate_limits WHERE key = ?", (key,))
        row = cur.fetchone()
        if row and (now - float(row["updated_at"])) < (lockout_minutes * 60 + 300):
            fails = int(row["fails"]) + 1
        else:
            fails = 1

        lockout_until = 0.0
        lock_sec = 0
        if fails >= max_fails:
            lock_sec = lockout_minutes * 60
            lockout_until = now + lock_sec

        cur.execute(
            """
            INSERT INTO rate_limits (key, fails, lockout_until, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET fails=excluded.fails, lockout_until=excluded.lockout_until, updated_at=excluded.updated_at
            """,
            (key, fails, lockout_until, now),
        )
        conn.commit()
        return fails, lock_sec


def clear_rate_limit(key: str):
    with get_db() as conn:
        conn.execute("DELETE FROM rate_limits WHERE key = ?", (key,))
        conn.commit()


# ==============================================================================
# AUDIT LOG & BACKUP / EXPORT
# ==============================================================================

def add_audit_log(
    operator_role: str,
    operator_name: str,
    action: str,
    summary: str,
    entity_type: str = "",
    entity_id: str = "",
    details: Optional[Dict[str, Any]] = None,
    ip: str = "",
):
    with get_db() as conn:
        cur = conn.cursor()
        created_at = time.strftime("%Y-%m-%d %H:%M:%S")
        cur.execute(
            """
            INSERT INTO audit_logs (operator_role, operator_name, action, entity_type, entity_id, summary, details_json, ip, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                operator_role,
                operator_name,
                action,
                entity_type,
                entity_id,
                summary,
                json.dumps(details or {}, ensure_ascii=False),
                ip,
                created_at,
            ),
        )
        # Keep last 500 entries
        cur.execute("DELETE FROM audit_logs WHERE id NOT IN (SELECT id FROM audit_logs ORDER BY id DESC LIMIT 500)")
        conn.commit()


def get_audit_logs(limit: int = 80, action_filter: str = "", operator_filter: str = "") -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        clauses = []
        params: List[Any] = []
        if action_filter and action_filter != "all":
            clauses.append("action = ?")
            params.append(action_filter)
        if operator_filter and operator_filter != "all":
            clauses.append("operator_role = ?")
            params.append(operator_filter)
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.append(limit)
        cur.execute(f"SELECT * FROM audit_logs {where_sql} ORDER BY id DESC LIMIT ?", params)
        rows = [dict(r) for r in cur.fetchall()]
        return rows


def export_full_backup() -> Dict[str, Any]:
    return {
        "schemaVersion": 1,
        "exportedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "perfumes": get_all_perfumes(),
        "aromaboxes": get_all_aromaboxes(),
        "secretBoxes": get_all_secret_boxes(),
        "siteContent": get_site_content(),
    }


def generate_perfumes_js_bundle() -> str:
    perfumes = get_all_perfumes(active_only=True)
    boxes = get_all_aromaboxes(active_only=True)
    secrets_list = get_all_secret_boxes(active_only=True)
    site_content = get_site_content()
    return (
        "/**\n * VOLODIUM PARFUM — Exported Catalog & Storefront Config\n */\n"
        + f"var PERFUMES_DATA = {json.dumps(perfumes, ensure_ascii=False, indent=2)};\n\n"
        + f"var AROMA_BOXES_DATA = {json.dumps(boxes, ensure_ascii=False, indent=2)};\n\n"
        + f"var SECRET_BOXES_DATA = {json.dumps(secrets_list, ensure_ascii=False, indent=2)};\n\n"
        + f"var VOLODIUM_SITE_CONTENT = {json.dumps(site_content, ensure_ascii=False, indent=2)};\n"
    )


# ==============================================================================
# CUSTOMER AUTH, CRM, ORDERS & MAINTENANCE MODE
# ==============================================================================

def normalize_email(email: str) -> str:
    return str(email or "").strip().lower()


def get_or_create_customer(email: str, name: str = "", phone: str = "") -> Dict[str, Any]:
    norm_email = normalize_email(email)
    if not norm_email:
        raise ValueError("Email cannot be empty")
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM customers WHERE email = ? COLLATE NOCASE", (norm_email,))
        row = cur.fetchone()
        now = time.time()
        if row:
            updates = []
            params = []
            if name and not row["name"]:
                updates.append("name = ?")
                params.append(name.strip())
            if phone and not row["phone"]:
                updates.append("phone = ?")
                params.append(phone.strip())
            if updates:
                params.append(row["id"])
                cur.execute(f"UPDATE customers SET {', '.join(updates)} WHERE id = ?", params)
                conn.commit()
                cur.execute("SELECT * FROM customers WHERE id = ?", (row["id"],))
                row = cur.fetchone()
            return dict(row)
        else:
            cur.execute(
                "INSERT INTO customers (email, name, phone, discount_used, created_at, last_login_at) VALUES (?, ?, ?, 0, ?, ?)",
                (norm_email, name.strip(), phone.strip(), now, now),
            )
            conn.commit()
            cust_id = cur.lastrowid
            cur.execute("SELECT * FROM customers WHERE id = ?", (cust_id,))
            return dict(cur.fetchone())


def get_customer_by_email(email: str) -> Optional[Dict[str, Any]]:
    norm_email = normalize_email(email)
    if not norm_email:
        return None
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM customers WHERE email = ? COLLATE NOCASE", (norm_email,))
        row = cur.fetchone()
        return dict(row) if row else None


def get_customer_by_id(customer_id: int) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM customers WHERE id = ?", (customer_id,))
        row = cur.fetchone()
        return dict(row) if row else None


def toggle_customer_discount(customer_id: int, discount_used: Optional[int] = None) -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        if discount_used is None:
            cur.execute("UPDATE customers SET discount_used = CASE WHEN discount_used = 1 THEN 0 ELSE 1 END WHERE id = ?", (customer_id,))
        else:
            cur.execute("UPDATE customers SET discount_used = ? WHERE id = ?", (1 if discount_used else 0, customer_id))
        conn.commit()
        return cur.rowcount > 0


def _get_otp_salt() -> str:
    return os.environ.get("VP_SECRET_KEY", "VP_AUTH_SALT_v1")


def create_auth_code(email: str, raw_code: str) -> bool:
    norm_email = normalize_email(email)
    if not norm_email or not raw_code:
        return False
    # Salt and hash code with environment secret
    code_hash = hashlib.sha256(f"{norm_email}:{raw_code}:{_get_otp_salt()}".encode("utf-8")).hexdigest()
    now = time.time()
    expires_at = now + 600.0  # 10 minutes
    with get_db() as conn:
        cur = conn.cursor()
        # Invalidate previous unexpired codes for this email
        cur.execute("DELETE FROM customer_auth_codes WHERE email = ? COLLATE NOCASE", (norm_email,))
        cur.execute(
            "INSERT INTO customer_auth_codes (email, code_hash, attempts, expires_at, created_at) VALUES (?, ?, 0, ?, ?)",
            (norm_email, code_hash, expires_at, now),
        )
        conn.commit()
        return True


def verify_auth_code(email: str, raw_code: str) -> Tuple[bool, str]:
    norm_email = normalize_email(email)
    if not norm_email or not raw_code:
        return False, "Неверные данные"
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM customer_auth_codes WHERE email = ? COLLATE NOCASE ORDER BY id DESC LIMIT 1", (norm_email,))
        row = cur.fetchone()
        if not row:
            return False, "Код не найден или истек. Запросите новый код"
        if row["expires_at"] < now:
            cur.execute("DELETE FROM customer_auth_codes WHERE id = ?", (row["id"],))
            conn.commit()
            return False, "Срок действия кода истек. Запросите новый"
        if row["attempts"] >= 5:
            cur.execute("DELETE FROM customer_auth_codes WHERE id = ?", (row["id"],))
            conn.commit()
            return False, "Превышено количество попыток ввода. Запросите новый код"

        expected_hash = row["code_hash"]
        actual_hash = hashlib.sha256(f"{norm_email}:{raw_code}:{_get_otp_salt()}".encode("utf-8")).hexdigest()
        if not hmac.compare_digest(expected_hash, actual_hash):
            cur.execute("UPDATE customer_auth_codes SET attempts = attempts + 1 WHERE id = ?", (row["id"],))
            conn.commit()
            remaining = 5 - (row["attempts"] + 1)
            return False, f"Неверный код. Осталось попыток: {remaining}"

        # Verified! Delete code so it cannot be reused
        cur.execute("DELETE FROM customer_auth_codes WHERE id = ?", (row["id"],))
        conn.commit()
        return True, "Код успешно подтвержден"


def create_customer_session(customer_id: int, ip: str = "", user_agent: str = "") -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_token(raw_token)
    now = time.time()
    expires_at = now + (30 * 86400.0)  # 30 days
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO customer_sessions (token_hash, customer_id, ip, user_agent, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (token_hash, customer_id, ip, user_agent[:250], expires_at, now),
        )
        cur.execute("UPDATE customers SET last_login_at = ? WHERE id = ?", (now, customer_id))
        conn.commit()
        return raw_token


def get_customer_by_session(raw_token: str) -> Optional[Dict[str, Any]]:
    if not raw_token:
        return None
    token_hash = hash_token(raw_token)
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM customer_sessions WHERE token_hash = ?", (token_hash,))
        sess = cur.fetchone()
        if not sess:
            return None
        if sess["expires_at"] < now:
            cur.execute("DELETE FROM customer_sessions WHERE token_hash = ?", (token_hash,))
            conn.commit()
            return None
        cur.execute("SELECT * FROM customers WHERE id = ?", (sess["customer_id"],))
        cust = cur.fetchone()
        return dict(cust) if cust else None


def revoke_customer_session(raw_token: str) -> bool:
    if not raw_token:
        return False
    token_hash = hash_token(raw_token)
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM customer_sessions WHERE token_hash = ?", (token_hash,))
        conn.commit()
        return cur.rowcount > 0


def create_order(order_data: Dict[str, Any]) -> Dict[str, Any]:
    now = time.time()
    # Generate unique readable order number: VP-YYMM-RAND
    date_prefix = time.strftime("%y%m")
    random_suffix = secrets.token_hex(2).upper()
    order_number = order_data.get("order_number") or f"VP-{date_prefix}-{random_suffix}"

    customer_email = normalize_email(order_data.get("customer_email") or "")
    if not customer_email:
        customer_email = "guest@volodiumparfum.ru"

    items = order_data.get("items") or []
    items_json = json.dumps(items, ensure_ascii=False) if isinstance(items, list) else str(order_data.get("items_json") or "[]")
    items_count = sum(item.get("qty", 1) for item in items) if isinstance(items, list) and items else int(order_data.get("items_count") or 1)

    subtotal = int(order_data.get("subtotal") or 0)
    discount_amount = int(order_data.get("discount_amount") or 0)
    total_price = int(order_data.get("total_price") or (subtotal - discount_amount))
    promo_code = str(order_data.get("promo_code") or "").strip().upper()

    customer_id = order_data.get("customer_id")
    with get_db() as conn:
        cur = conn.cursor()
        if not customer_id:
            cur.execute("SELECT id FROM customers WHERE email = ? COLLATE NOCASE", (customer_email,))
            c_row = cur.fetchone()
            if c_row:
                customer_id = c_row["id"]
            else:
                cur.execute(
                    "INSERT INTO customers (email, name, phone, discount_used, created_at, last_login_at) VALUES (?, ?, ?, 0, ?, ?)",
                    (customer_email, order_data.get("customer_name", ""), order_data.get("customer_phone", ""), now, now),
                )
                customer_id = cur.lastrowid

        cur.execute(
            """
            INSERT INTO orders (
                order_number, customer_id, customer_email, customer_name, customer_phone,
                messenger, delivery_type, delivery_address, comment,
                items_json, items_count, subtotal, discount_amount, promo_code, total_price,
                status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_number,
                customer_id,
                customer_email,
                order_data.get("customer_name", "").strip(),
                order_data.get("customer_phone", "").strip(),
                order_data.get("messenger", "Telegram").strip(),
                order_data.get("delivery_type", "").strip(),
                order_data.get("delivery_address", "").strip(),
                order_data.get("comment", "").strip(),
                items_json,
                items_count,
                subtotal,
                discount_amount,
                promo_code,
                total_price,
                order_data.get("status", "new"),
                now,
            ),
        )
        order_id = cur.lastrowid

        # Only mark customer discount_used if order was placed by an AUTHENTICATED customer session
        is_authenticated_order = bool(order_data.get("customer_id"))
        if is_authenticated_order and customer_id and (discount_amount > 0 or promo_code in ("СТАРТ", "START")):
            cur.execute("UPDATE customers SET discount_used = 1 WHERE id = ?", (customer_id,))

        conn.commit()
        cur.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
        res = dict(cur.fetchone())
        try:
            res["items"] = json.loads(res["items_json"])
        except Exception:
            res["items"] = []
        return res


def get_customer_orders(customer_id: int) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC", (customer_id,))
        rows = [dict(r) for r in cur.fetchall()]
        for r in rows:
            try:
                r["items"] = json.loads(r["items_json"])
            except Exception:
                r["items"] = []
        return rows


def get_all_customers_with_stats(search: str = "", limit: int = 50, offset: int = 0) -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        where_sql = ""
        params: List[Any] = []
        if search and search.strip():
            s = f"%{search.strip()}%"
            where_sql = "WHERE (c.email LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)"
            params.extend([s, s, s])

        count_sql = f"SELECT COUNT(*) FROM customers c {where_sql}"
        cur.execute(count_sql, params)
        total = cur.fetchone()[0]

        query = f"""
            SELECT c.*,
                   COUNT(o.id) as orders_count,
                   COALESCE(SUM(o.total_price), 0) as total_spent,
                   MAX(o.created_at) as last_order_at
            FROM customers c
            LEFT JOIN orders o ON c.id = o.customer_id
            {where_sql}
            GROUP BY c.id
            ORDER BY c.id DESC
            LIMIT ? OFFSET ?
        """
        cur.execute(query, params + [limit, offset])
        customers = [dict(r) for r in cur.fetchall()]

        # Global aggregate stats for CRM summary cards
        cur.execute("""
            SELECT COUNT(DISTINCT c.id) as total_customers,
                   COUNT(DISTINCT CASE WHEN o.id IS NOT NULL THEN c.id END) as buyers_count,
                   COUNT(o.id) as total_orders,
                   COALESCE(SUM(o.total_price), 0) as total_revenue,
                   SUM(CASE WHEN c.discount_used = 1 THEN 1 ELSE 0 END) as discount_claimed_count
            FROM customers c
            LEFT JOIN orders o ON c.id = o.customer_id
        """)
        agg = dict(cur.fetchone() or {})

        return {
            "total": total,
            "customers": customers,
            "aggregates": agg,
        }


def get_customer_detail(customer_id: int) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT c.*,
                   COUNT(o.id) as orders_count,
                   COALESCE(SUM(o.total_price), 0) as total_spent
            FROM customers c
            LEFT JOIN orders o ON c.id = o.customer_id
            WHERE c.id = ?
            GROUP BY c.id
        """, (customer_id,))
        row = cur.fetchone()
        if not row:
            return None
        res = dict(row)
        res["orders"] = get_customer_orders(customer_id)
        return res


def update_order_status(order_id: int, status: str) -> bool:
    allowed_statuses = {"new", "confirmed", "shipped", "completed", "cancelled"}
    if status not in allowed_statuses:
        return False
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
        conn.commit()
        return cur.rowcount > 0


def import_tilda_customers(rows: List[Dict[str, Any]]) -> Dict[str, int]:
    imported = 0
    skipped = 0
    now = time.time()
    with get_db() as conn:
        cur = conn.cursor()
        for r in rows:
            # Map various header casings from Tilda CRM
            email = None
            name = ""
            phone = ""
            for k, v in r.items():
                if not v:
                    continue
                k_clean = str(k).strip().lower()
                val_clean = str(v).strip()
                if k_clean in ("email", "e-mail", "почта", "электронная почта"):
                    email = val_clean
                elif k_clean in ("name", "имя", "фио", "клиент", "full_name"):
                    name = val_clean
                elif k_clean in ("phone", "телефон", "тел", "номер"):
                    phone = val_clean

            if not email or "@" not in email:
                skipped += 1
                continue

            norm_email = normalize_email(email)
            cur.execute("SELECT id FROM customers WHERE email = ? COLLATE NOCASE", (norm_email,))
            existing = cur.fetchone()
            if existing:
                # Update name/phone if missing
                cur.execute(
                    "UPDATE customers SET name = CASE WHEN name = '' THEN ? ELSE name END, phone = CASE WHEN phone = '' THEN ? ELSE phone END WHERE id = ?",
                    (name, phone, existing["id"]),
                )
                skipped += 1
            else:
                # Past Tilda customers default to discount_used = 1
                cur.execute(
                    "INSERT INTO customers (email, name, phone, discount_used, created_at, last_login_at) VALUES (?, ?, ?, 1, ?, 0)",
                    (norm_email, name, phone, now),
                )
                imported += 1
        conn.commit()
    return {"imported": imported, "skipped": skipped}


def get_maintenance_status() -> Dict[str, Any]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT value FROM site_settings WHERE key = 'maintenance_mode'")
        mode_row = cur.fetchone()
        enabled = mode_row["value"].lower() == "true" if mode_row else False

        cur.execute("SELECT value FROM site_settings WHERE key = 'maintenance_message'")
        msg_row = cur.fetchone()
        message = msg_row["value"] if msg_row else "На сайте ведутся технические работы. Скоро вернемся!"

        return {"enabled": enabled, "message": message}


def set_maintenance_status(enabled: bool, message: str = "") -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        now = time.time()
        val = "true" if enabled else "false"
        cur.execute(
            "INSERT INTO site_settings (key, value, updated_at) VALUES ('maintenance_mode', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            (val, now),
        )
        if message:
            cur.execute(
                "INSERT INTO site_settings (key, value, updated_at) VALUES ('maintenance_message', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                (message.strip(), now),
            )
        conn.commit()
        return True


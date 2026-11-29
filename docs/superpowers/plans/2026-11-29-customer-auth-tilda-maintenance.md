# Customer Auth (OTP), Personal Cabinet, 1-Discount Guard, CRM Orders, Tilda Importer & Maintenance Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement mandatory customer OTP email authentication for 100% of orders, a personal cabinet, server-side 1-discount-per-email enforcement, SQLite orders tracking, a comprehensive "Пользователи" CRM section with Tilda CSV/XLSX importer in the admin panel, and a 1-click Maintenance Mode toggle with an admin bypass.

**Architecture:** 
- Database: Extend SQLite WAL (`database.py`) with `customers`, `customer_auth_codes`, `customer_sessions`, and `orders` tables, with rate-limiting, PBKDF2/SHA-256 hashing, and query helpers.
- Backend (`server.py`): FastAPI endpoints for OTP issuance/verification (`/api/customer/*`), orders creation (`/api/orders/create`), and admin CRM management (`/api/admin/customers/*`, `/api/admin/orders/*`, `/api/admin/maintenance`). Add a maintenance middleware interceptor for storefront routes.
- Frontend (`assets/js/app.js`, `admin.js`, HTML files): Header personal cabinet modal, inline OTP checkout verification, and a dark luxury CRM tab with Tilda file drag-and-drop importer and maintenance switch.

**Tech Stack:** Python 3.10+, FastAPI, Starlette, Uvicorn, SQLite3 (WAL mode), `openpyxl` (for Excel imports), vanilla JavaScript (ES6+), CSS3.

**Spec:** [docs/superpowers/specs/2026-11-29-customer-auth-tilda-maintenance-design.md](file:///Users/ilavacik/Desktop/проект%20для%20вовы/docs/superpowers/specs/2026-11-29-customer-auth-tilda-maintenance-design.md)

## Global Constraints
- Mandatory OTP verification for 100% of orders; zero anonymous orders allowed.
- Strictly one welcome discount per email enforced on the backend (`discount_used = 1`).
- 0 rubles cost: In dev mode (`VP_ENV=development`), OTP code is logged and returned in dev hints; production uses standard free SMTP.
- Maintenance mode blocks public visitors and public APIs (503), but authenticated admins bypass the lock completely.
- Preserves existing PBKDF2 hashing, secure gateway tokens, and stealth admin route conventions.

## Review Focus
1. Malicious attempts to claim welcome discount twice by altering client JS payload must fail with HTTP 400.
2. Expired or brute-forced OTP codes (over 5 failed attempts or after 10 min) must be rejected.
3. Cart drawer checkout button (`#btnCartCheckout`) must route through the verified modal checkout flow, not bypass to Telegram.
4. Tilda file importer must gracefully handle both `.csv` (semicolon/comma) and `.xlsx` formats, ignoring header case and missing columns.
5. Maintenance mode toggle in admin must immediately affect public routes without restarting the server or breaking admin access.

---

### Task 1: SQLite WAL Database Layer for Customers, Auth Codes, Sessions, and Orders

**Files:**
- Modify: `database.py`
- Create: `tests/test_customer_db.py`

**Interfaces:**
- Produces:
  - `init_db()` updated to create `customers`, `customer_auth_codes`, `customer_sessions`, `orders`.
  - `get_or_create_customer(email: str, name: str = '', phone: str = '') -> Dict[str, Any]`
  - `get_customer_by_email(email: str) -> Optional[Dict[str, Any]]`
  - `get_customer_by_id(customer_id: int) -> Optional[Dict[str, Any]]`
  - `toggle_customer_discount(customer_id: int, discount_used: Optional[int] = None) -> bool`
  - `create_auth_code(email: str, raw_code: str) -> bool`
  - `verify_auth_code(email: str, raw_code: str) -> Tuple[bool, str]`
  - `create_customer_session(customer_id: int, ip: str = '', user_agent: str = '') -> str`
  - `get_customer_by_session(raw_token: str) -> Optional[Dict[str, Any]]`
  - `revoke_customer_session(raw_token: str) -> bool`
  - `create_order(order_data: Dict[str, Any]) -> Dict[str, Any]`
  - `get_customer_orders(customer_id: int) -> List[Dict[str, Any]]`
  - `get_all_customers_with_stats(search: str = '', limit: int = 50, offset: int = 0) -> Dict[str, Any]`
  - `get_customer_detail(customer_id: int) -> Optional[Dict[str, Any]]`
  - `update_order_status(order_id: int, status: str) -> bool`
  - `import_tilda_customers(rows: List[Dict[str, Any]]) -> Dict[str, int]`
  - `get_maintenance_status() -> Dict[str, Any]`
  - `set_maintenance_status(enabled: bool, message: str = '') -> bool`

- [x] **Step 1: Write the failing database tests in `tests/test_customer_db.py`**
- [x] **Step 2: Run test to verify it fails**
- [x] **Step 3: Implement database tables and helper functions in `database.py`**
- [x] **Step 4: Run test to verify all tests pass**
- [x] **Step 5: Commit changes**

---

### Task 2: Backend Customer Auth, Orders API, and Maintenance Middleware

**Files:**
- Modify: `server.py`
- Modify: `requirements.txt` (ensure `openpyxl` is listed)
- Create: `tests/test_server_customer_api.py`

**Interfaces:**
- Consumes: Task 1 database functions
- Produces:
  - `send_otp_email(email: str, code: str) -> bool`
  - Endpoint `POST /api/customer/request-code`
  - Endpoint `POST /api/customer/verify-code`
  - Endpoint `GET /api/customer/me`
  - Endpoint `POST /api/customer/logout`
  - Endpoint `POST /api/orders/create`
  - Middleware for maintenance mode checking `get_maintenance_status()`

- [x] **Step 1: Write API tests in `tests/test_server_customer_api.py`**
- [x] **Step 2: Run test to verify it fails**
- [x] **Step 3: Implement customer endpoints, order creation with discount guard, and maintenance middleware in `server.py`**
- [x] **Step 4: Run test to verify it passes**
- [x] **Step 5: Commit changes**

---

### Task 3: Backend Admin CRM Endpoints, Order Status Management, and Tilda Importer

**Files:**
- Modify: `server.py`
- Create: `tests/test_server_admin_crm.py`

**Interfaces:**
- Consumes: Task 1 and 2
- Produces:
  - Endpoint `GET /api/admin/customers`
  - Endpoint `GET /api/admin/customers/{customer_id}`
  - Endpoint `POST /api/admin/customers/{customer_id}/toggle-discount`
  - Endpoint `PATCH /api/admin/orders/{order_id}/status`
  - Endpoint `POST /api/admin/customers/import-tilda`
  - Endpoint `GET /api/admin/maintenance`
  - Endpoint `POST /api/admin/maintenance`

- [x] **Step 1: Write admin API tests in `tests/test_server_admin_crm.py`**
- [x] **Step 2: Run test to verify it fails**
- [x] **Step 3: Implement admin CRM and Tilda import endpoints in `server.py`**
- [x] **Step 4: Run test to verify it passes**
- [x] **Step 5: Commit changes**

---

### Task 4: Storefront UI: Customer Cabinet Modal & Navigation Bar

**Files:**
- Modify: `assets/css/style.css`
- Modify: `assets/js/app.js`
- Modify: `index.html`, `catalog.html`, `boxes.html`, `delivery.html`, `reviews.html`, `consultation.html`, `certificates.html`, `quiz.html`, `request.html`

**Interfaces:**
- Consumes: Task 2 `/api/customer/*` endpoints
- Produces:
  - Header button: `btnOpenCabinet` with user status indicator
  - Modal: `#customerCabinetModal` (Login form with email + 4-digit OTP; Logged-in profile with customer name, email, discount status, and order history)
  - JS functions: `openCustomerCabinet()`, `closeCustomerCabinet()`, `initCustomerCabinet()`, `refreshCustomerState()`

- [x] **Step 1: Add cabinet button markup to HTML page headers**
- [x] **Step 2: Add styles in `assets/css/style.css` matching luxury dark boutique aesthetic**
- [x] **Step 3: Implement cabinet state management and modal logic in `assets/js/app.js`**
- [x] **Step 4: Verify cabinet login, OTP verification, and order viewing in browser**
- [x] **Step 5: Commit changes**

---

### Task 5: Storefront UI: Mandatory 100% Verified Checkout Flow & Discount Guard

**Files:**
- Modify: `assets/js/app.js`
- Modify: Checkout modal markup in `index.html`, `catalog.html`, `boxes.html`

**Interfaces:**
- Consumes: Task 2 `/api/orders/create`
- Produces:
  - Updated `#btnCartCheckout` routing: opens checkout modal with contact and email verification
  - Checkout form with embedded 4-digit OTP step if customer is unauthenticated
  - Live feedback on welcome discount availability (`СТАРТ` / `START`)
  - Order creation calling `/api/orders/create` before redirecting to Telegram/WhatsApp with verified order ID

- [x] **Step 1: Update checkout modal markup in HTML files to support OTP verification step**
- [x] **Step 2: Update `assets/js/app.js` cart drawer button `#btnCartCheckout` to launch the verified checkout flow**
- [x] **Step 3: Connect checkout form submission to `/api/orders/create` and handle discount rejections**
- [x] **Step 4: Test checkout flow end-to-end: unauthenticated -> request OTP -> verify -> place order -> Telegram redirect**
- [x] **Step 5: Commit changes**

---

### Task 6: Admin Panel UI: "Пользователи" CRM Tab & Maintenance Mode Toggle

**Files:**
- Modify: `private_admin/admin.html`
- Modify: `private_admin/admin.js`
- Modify: `private_admin/admin.css`

**Interfaces:**
- Consumes: Task 3 Admin CRM APIs
- Produces:
  - Navigation tab: `data-tab="customers"` ("Пользователи")
  - Top header toggle: "Технические работы" button with pulse dot and status badge
  - Summary cards: Total Customers, Orders Count, Total Revenue, Discount Claimed
  - Search/filter bar for customers
  - Customers table with pagination and discount toggle button
  - Customer detail modal with orders history and order status changer
  - Tilda Importer modal with drag-and-drop file upload for `.csv` and `.xlsx`

- [x] **Step 1: Add "Пользователи" tab markup and maintenance button to `private_admin/admin.html`**
- [x] **Step 2: Add styling in `private_admin/admin.css` matching existing luxury dark UI**
- [x] **Step 3: Implement customer management, order status update, maintenance switch, and Tilda file parser in `private_admin/admin.js`**
- [x] **Step 4: Test all admin interactions (search, filter, status change, discount toggle, Tilda upload)**
- [x] **Step 5: Commit changes**

---

### Task 7: Maintenance Mode Public Screen & Comprehensive Verification

**Files:**
- Modify: `server.py`
- Create: `tests/test_maintenance_e2e.py`

**Interfaces:**
- Consumes: Tasks 1-6
- Produces:
  - Branded luxury HTML maintenance page served to public visitors
  - Admin bypass verified
  - Full end-to-end regression and security test run

- [x] **Step 1: Implement luxury branded maintenance screen in `server.py`**
- [x] **Step 2: Write end-to-end test in `tests/test_maintenance_e2e.py` verifying admin bypass and 503 public response**
- [x] **Step 3: Execute full test suite across database, customer auth, admin CRM, and maintenance**
- [x] **Step 4: Verify storefront and admin panel locally**
- [x] **Step 5: Commit changes**

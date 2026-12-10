# Inventory Studio

A full-stack inventory tracker for small shops and stockrooms. Manage products, record every stock movement with a reason, and spot low stock before it runs out.

**Stack:** FastAPI · SQLAlchemy 2 · PostgreSQL · Alembic · React · pytest · GitHub Actions

---

## Features

- **Product catalogue**: SKU, category, price, description and a per-product reorder level.
- **Stock in / stock out**: every change is recorded as a movement (restock, sale, return, damaged, adjustment) with an optional note such as an invoice number.
- **Audit trail**: quantities never change silently. Product edits can't touch stock, only movements can.
- **Low-stock alerts**: items at or below their reorder level are highlighted, and you can filter to just those.
- **Dashboard**: product count, units on hand, total inventory value, and items to reorder.
- **CSV import and export**: bulk-load products from a spreadsheet (new SKUs are created, existing ones updated, and stock differences are logged), or download the inventory for Excel or Google Sheets. One bad row rejects the whole file, with row-by-row error messages.
- **Safe under concurrency**: stock updates lock the product row, so two simultaneous sales can't oversell.
- **Responsive UI**: on phones the table turns into cards and the stock form becomes a bottom sheet.

## Architecture

```mermaid
flowchart LR
    UI["React app<br/>(components + api.js)"] -- JSON over HTTP --> API["FastAPI routers"]
    API --> CRUD["crud.py<br/>business rules"]
    CRUD --> ORM["SQLAlchemy models"]
    ORM --> DB[("PostgreSQL")]
    ALE["Alembic migrations"] --> DB
```

| Layer | Responsibility |
|---|---|
| `routers/` | HTTP only: parse the request, call business logic, return a response |
| `schemas.py` | Validate input and shape output (Pydantic) |
| `crud.py` | Business rules such as unique SKUs, no negative stock, and logging every movement |
| `models.py` | Database tables and constraints (SQLAlchemy) |
| `alembic/` | Versioned schema changes |

## Project structure

```
backend/
  app/
    main.py          app setup, CORS, error handlers, health check
    config.py        settings from environment variables / .env
    database.py      engine, session, get_db dependency
    models.py        Product, StockMovement tables
    schemas.py       request/response models
    crud.py          business logic
    csv_io.py        CSV parsing / export
    import_csv.py    command-line CSV import
    routers/         products.py, reports.py
    seed.py          demo data
  data/              sample_products.csv
  alembic/           migrations
  tests/             pytest suite (in-memory SQLite)
frontend/
  src/
    api.js           every backend call in one place
    App.js           page state and data loading
    components/      StatCards, ProductForm, ProductTable, StockModal, ActivityFeed
    utils/           formatting helpers, useDebounce hook
.github/workflows/   CI: lint, tests, migrations, frontend build
```

## Getting started

**Prerequisites:** Python 3.12+, Node 20+, PostgreSQL 15+

### 1. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

cp .env.example .env            # then set your PostgreSQL password in .env
createdb inventory_studio       # or create it in pgAdmin

alembic upgrade head            # create the tables
python -m app.seed              # optional: demo data
python -m app.import_csv data/sample_products.csv   # optional: 24 more products
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000. Interactive docs are at **http://localhost:8000/docs**.

### 2. Frontend

```bash
cd frontend
npm install
npm start
```

The app opens at http://localhost:3000. To point it at another API, set `REACT_APP_API_URL` (see `frontend/.env.example`).

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/products?search=&category=&low_stock=` | List and filter products |
| POST | `/api/products` | Create a product (optional opening stock) |
| GET | `/api/products/{id}` | Get one product |
| PATCH | `/api/products/{id}` | Partial update (not quantity) |
| DELETE | `/api/products/{id}` | Delete a product and its history |
| POST | `/api/products/{id}/stock` | Record stock in/out `{change, reason, note}` |
| GET | `/api/products/{id}/movements` | One product's stock history |
| GET | `/api/products/export` | Download CSV |
| POST | `/api/products/import` | Upload CSV (multipart `file`) |
| GET | `/api/movements?limit=` | Recent activity across all products |
| GET | `/api/dashboard` | Summary numbers |
| GET | `/api/health` | Health check (API + database) |

Errors use a consistent shape: `404` not found, `409` conflict (duplicate SKU, not enough stock) and `422` invalid input, each with a readable `detail` message.

## CSV format

| Column | Required | Notes |
|---|---|---|
| `SKU` | yes | Letters, numbers, `-` and `_`; stored in upper case |
| `Name` | yes | |
| `Price` | yes | e.g. `19.99` |
| `Category` | no | Defaults to `General` |
| `Quantity` | no | Opening stock for new SKUs, stock count for existing ones |
| `Reorder level` | no | Defaults to `5` |
| `Description` | no | |

Headers are case-insensitive and extra columns are ignored, so an exported file can be edited and imported again. See [`backend/data/sample_products.csv`](backend/data/sample_products.csv).

## Testing

```bash
cd backend
pytest              # 18 tests, in-memory SQLite, never touches your real data
ruff check .        # lint
```

CI runs these on every push, applies the migrations to a real PostgreSQL instance, and builds the frontend.

## Design decisions

- **Money is stored as `NUMERIC(10,2)`**, not float, so totals are exact to the cent.
- **Quantity changes only through stock movements.** The movements table is the source of truth for *why* stock changed.
- **Database constraints back up the API validation**: `quantity >= 0`, `price >= 0` and a unique SKU are enforced in PostgreSQL itself.
- **Business logic raises domain errors** (`NotFoundError`, `ConflictError`); one handler maps them to HTTP status codes.
- **No secrets in code**: configuration comes from environment variables, and `.env` is git-ignored.

## Roadmap

- User accounts and roles (who made each movement)
- Server-side pagination for large catalogues
- Suppliers and purchase orders
- Docker Compose for one-command setup

# Inventory Studio

A full-stack inventory management web app for small shops and stockrooms. Keep track of your products, record every stock change, and see what needs reordering at a glance.

Built with **FastAPI**, **PostgreSQL** and **React**.

## Features

- Add, edit, search and delete products (SKU, category, price, description)
- Stock in / stock out with a reason: restock, sale, return, damaged, adjustment
- Full stock history for every product
- Low-stock alerts based on a reorder level you set per product
- Dashboard with total products, units in stock and inventory value
- Import products from CSV and export your inventory to CSV
- Responsive design that works on desktop, tablet and mobile

## Tech Stack

| Part | Technology |
|---|---|
| Backend | Python, FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL, Alembic (migrations) |
| Frontend | React, Axios, CSS |
| Testing | pytest, Ruff |
| CI | GitHub Actions |

## Getting Started

### Prerequisites

- Python 3.12 or newer
- Node.js 20 or newer
- PostgreSQL

### 1. Clone the repository

```bash
git clone https://github.com/GihanthaDeshabi/inventory-studio.git
cd inventory-studio
```

### 2. Set up the backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # On macOS/Linux: source venv/bin/activate
pip install -r requirements-dev.txt
```

Create a PostgreSQL database (for example `inventory_studio`). Then copy the example environment file and add your database password:

```bash
cp .env.example .env
```

```env
DATABASE_URL=postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/inventory_studio
CORS_ORIGINS=["http://localhost:3000"]
```

Create the tables and start the server:

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000, and the interactive API docs are at http://localhost:8000/docs.

**Optional:** load sample data.

```bash
python -m app.seed                               # 6 demo products
python -m app.import_csv data/sample_products.csv  # 24 more products
```

### 3. Set up the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm start
```

The app opens at http://localhost:3000.

## Usage

1. **Add a product** with the form at the top of the page.
2. **Record stock changes** with the **Stock** button on any product row.
3. **Find products** with the search box, or click **Low stock only** to see what needs reordering.
4. **Import or export** your inventory with the **Import CSV** and **Export CSV** buttons.

### CSV format

| Column | Required | Example |
|---|---|---|
| SKU | Yes | `LAP-001` |
| Name | Yes | `Laptop Pro 14` |
| Price | Yes | `1199.00` |
| Category | No | `Computers` |
| Quantity | No | `12` |
| Reorder level | No | `4` |
| Description | No | `16 GB RAM, 512 GB SSD` |

See [`backend/data/sample_products.csv`](backend/data/sample_products.csv) for a full example.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/products` | List products (supports `search`, `category`, `low_stock`) |
| POST | `/api/products` | Create a product |
| GET | `/api/products/{id}` | Get a product |
| PATCH | `/api/products/{id}` | Update a product |
| DELETE | `/api/products/{id}` | Delete a product |
| POST | `/api/products/{id}/stock` | Add or remove stock |
| GET | `/api/products/{id}/movements` | Stock history for a product |
| POST | `/api/products/import` | Import products from CSV |
| GET | `/api/products/export` | Export products to CSV |
| GET | `/api/movements` | Recent stock activity |
| GET | `/api/dashboard` | Dashboard summary |
| GET | `/api/health` | Health check |

## Running Tests

```bash
cd backend
pytest
ruff check .
```

## Project Structure

```
inventory-studio/
├── backend/
│   ├── app/
│   │   ├── main.py          # App setup and routes
│   │   ├── config.py        # Settings from .env
│   │   ├── database.py      # Database connection
│   │   ├── models.py        # Database tables
│   │   ├── schemas.py       # Request/response validation
│   │   ├── crud.py          # Business logic
│   │   ├── csv_io.py        # CSV import/export
│   │   └── routers/         # API endpoints
│   ├── alembic/             # Database migrations
│   ├── data/                # Sample CSV
│   └── tests/               # Tests
├── frontend/
│   └── src/
│       ├── App.js           # Main page
│       ├── api.js           # API calls
│       └── components/      # UI components
└── docs/
    └── LEARNING.md          # How the project works, step by step
```

## Future Improvements

- User login and roles
- Pagination for large inventories
- Supplier management
- Docker setup

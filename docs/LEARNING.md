# Learning guide: from tutorial project to real-world app

This guide explains **what changed and why**. Read it next to the code. Each section names the file to open.

---

## 1. The big picture: what happens when you click "Record movement"

```
StockModal.js  →  App.js handleStock()  →  api.js adjustStock()
     →  HTTP POST /api/products/3/stock  {change: -2, reason: "sale"}
     →  routers/products.py adjust_stock()     (HTTP layer)
     →  schemas.py StockAdjust                 (validates the JSON)
     →  crud.py adjust_stock()                 (business rules)
     →  models.py Product / StockMovement      (database rows)
     →  PostgreSQL
```

Each layer has **one job**. When something breaks, you know where to look.

---

## 2. What changed from the tutorial version

| Tutorial version | Now | Why it matters |
|---|---|---|
| Password written in `database.py` | `.env` file, read by `config.py` | Secrets pushed to GitHub get stolen within minutes by bots |
| Everything in one `main.py` | `routers/`, `crud.py`, `schemas.py`, `models.py` | Small files with one job are easier to read, test and change |
| Client sends the `id` | Database generates the `id` | Two users could pick the same id; the database never will |
| `price` as `Float` | `Numeric(10, 2)` | `0.1 + 0.2 = 0.30000000000000004` in floats, which is wrong for money |
| Edit form can set any quantity | Quantity changes only through **stock movements** | Real shops must answer "where did 5 laptops go?" |
| `create_all()` on startup | **Alembic migrations** | You can change tables later without deleting your data |
| Errors: 500 crash or `null` | Clear `404` / `409` / `422` with a message | The frontend can show the user what went wrong |
| No tests | 18 pytest tests + GitHub CI | You can change code with confidence |
| Sort mutated React state | Copy, then sort (`[...products].sort`) | Mutating state causes subtle React bugs |

---

## 3. Backend concepts

### 3.1 Configuration: `app/config.py`
`Settings` is a Pydantic class. Each field is read from an **environment variable** with the same name (`DATABASE_URL`), or from the `.env` file.

- `.env` holds real values. It is in `.gitignore` and is **never committed**.
- `.env.example` shows other developers which variables they need, with fake values. It **is** committed.

`@lru_cache` means settings are built once, not on every request.

### 3.2 Database session: `app/database.py`
```python
def get_db():
    db = SessionLocal()
    try:
        yield db        # the route runs here
    finally:
        db.close()      # always runs, even after an error
```
This is a **FastAPI dependency**. In a route, `db: DB` means "FastAPI, give me a session and clean it up afterwards". You never forget to close a connection.

### 3.3 Models: `app/models.py`
SQLAlchemy 2.0 style uses type hints:
```python
quantity: Mapped[int] = mapped_column(default=0)
```
- `CheckConstraint("quantity >= 0")`: even if the Python code has a bug, **PostgreSQL itself refuses** negative stock. This is called *defence in depth*.
- `relationship(... cascade="all, delete-orphan")`: deleting a product deletes its movements too.
- `StockMovement` is the **audit trail**: one row per change, never edited.

### 3.4 Schemas vs models: `app/schemas.py`
| Model (`models.py`) | Schema (`schemas.py`) |
|---|---|
| How data is **stored** | What the API **accepts and returns** |
| SQLAlchemy | Pydantic |

There are separate schemas for each job:
- `ProductCreate` requires `sku`, `name` and `price`.
- `ProductUpdate` makes every field optional (a **partial** update) and has **no** `quantity`.
- `ProductRead` is what the API returns, including the computed `is_low_stock`.

`StockAdjust.check_direction` is a **model validator**: a "sale" must have a negative change. Bad input never reaches the database.

### 3.5 Business logic: `app/crud.py`
Routes stay thin; rules live here. Notice that `crud.py` never mentions HTTP. It raises `NotFoundError` / `ConflictError`, and `main.py` turns them into 404 / 409:
```python
@app.exception_handler(ConflictError)
def conflict_handler(_, exc):
    return JSONResponse(status_code=409, content={"detail": str(exc)})
```
Why? The same functions also work from `seed.py`, from tests, or from a future CLI tool.

**Row locking** in `adjust_stock`:
```python
product = db.get(Product, product_id, with_for_update=True)
```
Two cashiers sell the last item at the same second. Without a lock, both read `quantity = 1`, both write `0`, and you sold 2 items you didn't have. `FOR UPDATE` makes the second request wait until the first commits.

**Aggregation in SQL** in `dashboard_stats`: one query uses `SUM` and `COUNT ... FILTER`, so the database does the maths instead of loading every product into Python.

### 3.6 Routers: `app/routers/products.py`
- `APIRouter(prefix="/products")` groups related endpoints.
- `status_code=201` for create and `204` for delete are the correct HTTP codes.
- The `/export` route is declared **before** `/{product_id}`. Otherwise FastAPI would try to read "export" as a product id.
- `PATCH` (partial update) is used instead of `PUT` (replace everything).

### 3.7 CSV import: `app/csv_io.py`, `crud.import_products`
A real-world feature with three useful lessons:
- **Validate everything first, then write.** `parse_products` checks every row with the same `ProductCreate` schema the API uses. If any row fails, nothing is saved. A half-imported file is worse than none.
- **One function, many entry points.** The API endpoint (`POST /api/products/import`) and the command line (`python -m app.import_csv file.csv`) both call `crud.import_products`. Logic is never copied.
- **Upsert by SKU.** New SKU → create. Existing SKU → update, and record the quantity difference as an `adjustment` movement, so the audit trail stays complete.

Small safety details: a 2 MB size limit, `utf-8-sig` decoding (Excel adds an invisible BOM character), and duplicate SKUs inside the file are reported with both row numbers.

### 3.8 Migrations: `alembic/`
Migrations are **version control for your database tables**.

```bash
# 1. change a model in models.py (e.g. add a "supplier" column)
alembic revision --autogenerate -m "add supplier to products"
# 2. open the new file in alembic/versions/ and check it
alembic upgrade head        # apply
alembic downgrade -1        # undo the last one
```
Every developer and every server runs the same steps and ends up with the same tables.

### 3.9 Tests: `tests/`
- `conftest.py` creates a **fresh in-memory SQLite database** for each test, so your real data is never touched.
- `app.dependency_overrides[get_db] = override_get_db` swaps the real database for the test one. This is the payoff of dependency injection.
- `make_product` is a **factory fixture**: a helper that creates test data in one line.

A good test name reads like a rule: `test_cannot_sell_more_than_in_stock`.

---

## 4. Frontend concepts

### 4.1 One place for API calls: `src/api.js`
Components call `api.adjustStock(id, data)` and never build URLs. If the backend URL changes, you edit one line. `getErrorMessage` turns any error (network, 409, 422 list) into one readable sentence.

### 4.2 Components and props: `src/components/`
Each component draws one part of the screen and receives data through **props**:
```jsx
<ProductTable products={sortedProducts} onEdit={handleEdit} onDelete={handleDelete} />
```
`App.js` **owns the state**; children only display it and call back (`onEdit`). This is called *lifting state up*.

### 4.3 Loading data: `App.js` `loadAll`
- `Promise.all` loads products, dashboard and activity **in parallel**, which is faster than one after another.
- `useDebounce(search)` waits until the user stops typing for 300 ms, so typing "laptop" sends 1 request, not 6.
- `requestId` ignores **stale responses**. If an old search answers after a new one, it is thrown away.

### 4.4 Never mutate state
```js
[...products].sort(...)   // ✅ copy, then sort
products.sort(...)        // ❌ changes React state in place
```

### 4.5 Responsive design: `App.css`
Media queries at 1100 / 960 / 720 / 600 / 400 px. At 720 px the table turns into cards using `data-label` attributes:
```css
td[data-label]::before { content: attr(data-label); }
```
Inputs use `font-size: 16px` on phones because iPhones zoom into smaller inputs.

### 4.6 Environment variables
`REACT_APP_API_URL` is read at **build** time. In production you build with the real API URL.

---

## 5. Git and GitHub

`.gitignore` keeps these **out** of the repository:
- `.env`: your password
- `mypenvi/`, `node_modules/`: huge, and recreated from `requirements*.txt` / `package.json`
- `__pycache__/`, `build/`: generated files

**Rule:** if a file can be regenerated, or contains a secret, it does not belong in git.

`.github/workflows/ci.yml` runs on GitHub after every push: lint, tests, migrations on a real PostgreSQL, and the frontend build. A green ✓ on your repo tells visitors the project works.

---

## 6. Exercises (do them in order)

1. **Add a field.** Add `supplier: str` to `Product`. Update the model, schemas and form, create a migration, and add a test.
2. **Product history.** Add a "History" button that opens a modal using `GET /api/products/{id}/movements`.
3. **Import preview.** Add `?dry_run=true` to the import endpoint that validates and returns counts without saving. Show a confirmation step in the UI.
4. **Category filter.** The backend already supports `?category=`. Add a dropdown to the toolbar.
5. **Pagination.** Add `limit` and `offset` to `list_products` and return `{items, total}`. Add Previous / Next buttons.
6. **Authentication.** Add users with hashed passwords (`pwdlib`) and JWT tokens (`PyJWT`). Record *who* made each movement. FastAPI's "Security" tutorial is the guide.
7. **Deploy.** Put PostgreSQL + API on Render or Railway and the frontend on Vercel or Netlify.

---

## 7. Glossary

| Term | Meaning |
|---|---|
| **SKU** | Stock Keeping Unit, a shop's own unique product code |
| **ORM** | Object-Relational Mapper: Python classes ↔ database tables (SQLAlchemy) |
| **Migration** | A versioned script that changes the database structure |
| **Dependency injection** | FastAPI passes things (like `db`) into your function instead of you creating them |
| **Idempotent** | Safe to run twice with the same result (like `seed.py`) |
| **CORS** | Browser rule: a page on port 3000 may call port 8000 only if the API allows it |
| **CI** | Continuous Integration: automatic checks on every push |
| **422 / 409 / 404** | Invalid input / conflicts with current data / doesn't exist |

"""Business logic. Routes stay thin and call these functions.

Functions raise NotFoundError / ConflictError instead of HTTP errors, so this
module knows nothing about HTTP; main.py turns them into 404 / 409 responses.
"""

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models import MovementReason, Product, StockMovement
from app.schemas import DashboardStats, ImportResult, ProductCreate, ProductUpdate, StockAdjust


class NotFoundError(Exception):
    pass


class ConflictError(Exception):
    pass


# ---------- Products ----------
def list_products(
    db: Session, search: str | None = None, category: str | None = None, low_stock: bool = False
) -> list[Product]:
    stmt = select(Product).order_by(Product.name)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
                Product.category.ilike(pattern),
                Product.description.ilike(pattern),
            )
        )
    if category:
        stmt = stmt.where(Product.category == category)
    if low_stock:
        stmt = stmt.where(Product.quantity <= Product.reorder_level)
    return list(db.scalars(stmt))


def get_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFoundError(f"Product {product_id} not found")
    return product


def _ensure_sku_free(db: Session, sku: str, exclude_id: int | None = None) -> None:
    stmt = select(Product.id).where(Product.sku == sku)
    if exclude_id is not None:
        stmt = stmt.where(Product.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"SKU '{sku}' is already in use")


def _commit(db: Session, conflict_message: str) -> None:
    """Commit, turning a unique-constraint race into a clean 409 instead of a 500."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(conflict_message) from exc


def create_product(db: Session, data: ProductCreate) -> Product:
    _ensure_sku_free(db, data.sku)
    product = Product(**data.model_dump())
    db.add(product)
    if data.quantity > 0:
        # Opening stock is recorded too, so the history always adds up.
        product.movements.append(
            StockMovement(
                change=data.quantity,
                quantity_after=data.quantity,
                reason=MovementReason.INITIAL,
                note="Opening stock",
            )
        )
    _commit(db, f"SKU '{data.sku}' is already in use")
    db.refresh(product)
    return product


def update_product(db: Session, product_id: int, data: ProductUpdate) -> Product:
    product = get_product(db, product_id)
    changes = data.model_dump(exclude_unset=True)  # only fields the client sent
    if "sku" in changes:
        _ensure_sku_free(db, changes["sku"], exclude_id=product_id)
    for field, value in changes.items():
        setattr(product, field, value)
    _commit(db, "SKU is already in use")
    db.refresh(product)
    return product


def delete_product(db: Session, product_id: int) -> None:
    product = get_product(db, product_id)
    db.delete(product)
    db.commit()


# ---------- Stock ----------
def adjust_stock(db: Session, product_id: int, data: StockAdjust) -> StockMovement:
    # with_for_update locks the row until commit: two people selling the last
    # item at the same moment can't both succeed and push stock below zero.
    product = db.get(Product, product_id, with_for_update=True)
    if product is None:
        raise NotFoundError(f"Product {product_id} not found")

    new_quantity = product.quantity + data.change
    if new_quantity < 0:
        db.rollback()  # release the lock
        raise ConflictError(f"Not enough stock: only {product.quantity} available")

    product.quantity = new_quantity
    movement = StockMovement(
        product=product,
        change=data.change,
        quantity_after=new_quantity,
        reason=data.reason,
        note=data.note,
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


def list_movements(
    db: Session, product_id: int | None = None, limit: int = 50
) -> list[StockMovement]:
    stmt = (
        select(StockMovement)
        .options(selectinload(StockMovement.product))  # avoid one query per row
        .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
        .limit(limit)
    )
    if product_id is not None:
        stmt = stmt.where(StockMovement.product_id == product_id)
    return list(db.scalars(stmt))


# ---------- CSV import ----------
UPDATABLE_FIELDS = ("name", "description", "category", "price", "reorder_level")


def import_products(db: Session, rows: list[ProductCreate]) -> ImportResult:
    """Create new SKUs, update existing ones, in a single transaction.

    For existing products the CSV quantity is treated as a stock count: any
    difference is recorded as an 'adjustment' movement, so history stays complete.
    """
    skus = [row.sku for row in rows]
    existing = {p.sku: p for p in db.scalars(select(Product).where(Product.sku.in_(skus)))}
    created = updated = 0

    for row in rows:
        product = existing.get(row.sku)
        if product is None:
            product = Product(**row.model_dump())
            if row.quantity > 0:
                product.movements.append(
                    StockMovement(
                        change=row.quantity,
                        quantity_after=row.quantity,
                        reason=MovementReason.INITIAL,
                        note="Imported from CSV",
                    )
                )
            db.add(product)
            created += 1
            continue

        for field in UPDATABLE_FIELDS:
            setattr(product, field, getattr(row, field))
        difference = row.quantity - product.quantity
        if difference:
            product.quantity = row.quantity
            product.movements.append(
                StockMovement(
                    change=difference,
                    quantity_after=row.quantity,
                    reason=MovementReason.ADJUSTMENT,
                    note="Stock count from CSV import",
                )
            )
        updated += 1

    _commit(db, "Import failed: a SKU was created by someone else at the same time")
    return ImportResult(created=created, updated=updated)


# ---------- Dashboard ----------
def dashboard_stats(db: Session) -> DashboardStats:
    # One query computes every number, instead of loading all products into Python.
    low = Product.quantity <= Product.reorder_level
    row = db.execute(
        select(
            func.count(Product.id),
            func.coalesce(func.sum(Product.quantity), 0),
            func.coalesce(func.sum(Product.quantity * Product.price), 0),
            func.count(Product.id).filter(low),
            func.count(Product.id).filter(Product.quantity == 0),
        )
    ).one()
    return DashboardStats(
        total_products=row[0],
        total_units=row[1],
        inventory_value=round(row[2], 2),
        low_stock_count=row[3],
        out_of_stock_count=row[4],
    )

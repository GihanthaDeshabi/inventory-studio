from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app import crud, csv_io
from app.database import get_db
from app.schemas import (
    ImportResult,
    MovementRead,
    ProductCreate,
    ProductRead,
    ProductUpdate,
    StockAdjust,
)

MAX_IMPORT_BYTES = 2 * 1024 * 1024  # 2 MB is thousands of products; stops huge uploads

router = APIRouter(prefix="/products", tags=["Products"])

# Reusable type alias: "a database session provided by FastAPI".
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[ProductRead])
def list_products(
    db: DB,
    search: Annotated[str | None, Query(max_length=100)] = None,
    category: str | None = None,
    low_stock: bool = False,
):
    """List products, optionally filtered by text search, category or low stock."""
    return crud.list_products(db, search=search, category=category, low_stock=low_stock)


# Declared before /{product_id} so "export" is not parsed as a product id.
@router.get("/export", response_class=Response)
def export_products_csv(db: DB):
    """Download the full inventory as a CSV file (opens in Excel / Google Sheets)."""
    return Response(
        content=csv_io.export_products(crud.list_products(db)),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="inventory.csv"'},
    )


@router.post("/import", response_model=ImportResult)
async def import_products_csv(file: UploadFile, db: DB):
    """Upload a CSV: new SKUs are created, existing SKUs are updated.

    All rows are validated first; if any row is invalid nothing is imported.
    """
    content = await file.read(MAX_IMPORT_BYTES + 1)
    if len(content) > MAX_IMPORT_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 2 MB)")
    try:
        text = content.decode("utf-8-sig")  # utf-8-sig strips the BOM Excel adds
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="File must be UTF-8 encoded CSV") from exc
    try:
        rows = csv_io.parse_products(text)
    except csv_io.CSVImportError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return crud.import_products(db, rows)


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
def create_product(data: ProductCreate, db: DB):
    return crud.create_product(db, data)


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: DB):
    return crud.get_product(db, product_id)


@router.patch("/{product_id}", response_model=ProductRead)
def update_product(product_id: int, data: ProductUpdate, db: DB):
    return crud.update_product(db, product_id, data)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: DB):
    crud.delete_product(db, product_id)


@router.post(
    "/{product_id}/stock", response_model=MovementRead, status_code=status.HTTP_201_CREATED
)
def adjust_stock(product_id: int, data: StockAdjust, db: DB):
    """Record stock in (positive change) or stock out (negative change)."""
    return crud.adjust_stock(db, product_id, data)


@router.get("/{product_id}/movements", response_model=list[MovementRead])
def product_movements(product_id: int, db: DB, limit: Annotated[int, Query(ge=1, le=500)] = 50):
    crud.get_product(db, product_id)  # 404 if the product doesn't exist
    return crud.list_movements(db, product_id=product_id, limit=limit)

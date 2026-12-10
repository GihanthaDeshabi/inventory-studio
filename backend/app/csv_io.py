"""CSV import / export for products.

The import accepts the same columns the export produces, so you can export,
edit in Excel, and import again. Header names are case-insensitive.
"""

import csv
import io
from collections.abc import Iterable

from pydantic import ValidationError

from app.models import Product
from app.schemas import ProductCreate

EXPORT_HEADERS = [
    "SKU",
    "Name",
    "Category",
    "Price",
    "Quantity",
    "Reorder level",
    "Description",
    "Value",
]

# CSV header (lower-case) -> schema field. "Value" is computed, so it's ignored.
COLUMN_MAP = {
    "sku": "sku",
    "name": "name",
    "category": "category",
    "price": "price",
    "quantity": "quantity",
    "reorder level": "reorder_level",
    "reorder_level": "reorder_level",
    "description": "description",
}
REQUIRED = {"sku", "name", "price"}


class CSVImportError(Exception):
    """Raised with a list of human-readable problems; nothing is imported."""

    def __init__(self, errors: list[str]):
        self.errors = errors
        super().__init__("; ".join(errors[:5]) + (" …" if len(errors) > 5 else ""))


def export_products(products: Iterable[Product]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(EXPORT_HEADERS)
    for p in products:
        writer.writerow(
            [
                p.sku,
                p.name,
                p.category,
                p.price,
                p.quantity,
                p.reorder_level,
                p.description,
                p.price * p.quantity,
            ]
        )
    return buffer.getvalue()


def parse_products(text: str) -> list[ProductCreate]:
    """Validate every row first. Any problem -> CSVImportError listing all of them."""
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise CSVImportError(["The file is empty"])

    columns = {h: COLUMN_MAP.get(h.strip().lower()) for h in reader.fieldnames}
    missing = REQUIRED - set(columns.values())
    if missing:
        raise CSVImportError([f"Missing required column(s): {', '.join(sorted(missing))}"])

    rows: list[ProductCreate] = []
    errors: list[str] = []
    seen: dict[str, int] = {}
    # Row 1 is the header, so data starts at line 2 (matches what Excel shows).
    for line, raw in enumerate(reader, start=2):
        data = {
            field: value.strip()
            for header, value in raw.items()
            if (field := columns.get(header)) and value is not None and value.strip() != ""
        }
        if not data:
            continue  # skip blank lines
        try:
            row = ProductCreate(**data)
        except ValidationError as exc:
            for err in exc.errors():
                field = err["loc"][0] if err["loc"] else "row"
                errors.append(f"Row {line}, {field}: {err['msg']}")
            continue
        if row.sku in seen:
            errors.append(f"Row {line}: SKU {row.sku} already appears on row {seen[row.sku]}")
            continue
        seen[row.sku] = line
        rows.append(row)

    if errors:
        raise CSVImportError(errors)
    if not rows:
        raise CSVImportError(["No product rows found"])
    return rows

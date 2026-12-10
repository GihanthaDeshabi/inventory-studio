"""Load demo data so the app isn't empty on first run.

Usage (from the backend folder):  python -m app.seed
Only runs when the products table is empty, so it's safe to run twice.
"""

from decimal import Decimal

from sqlalchemy import func, select

from app import crud
from app.database import SessionLocal
from app.models import Product
from app.schemas import ProductCreate, StockAdjust

PRODUCTS = [
    (
        "LAP-001",
        "Laptop Pro 14",
        "14-inch laptop, 16 GB RAM, 512 GB SSD",
        "Computers",
        "1199.00",
        12,
        4,
    ),
    ("PHN-001", "Smartphone X", "6.1-inch OLED, 128 GB", "Phones", "799.00", 20, 6),
    ("AUD-001", "Noise-Cancelling Headphones", "Over-ear, 30h battery", "Audio", "149.00", 15, 5),
    ("WCH-001", "Smartwatch S2", "GPS, heart-rate, water resistant", "Wearables", "249.00", 3, 5),
    ("ACC-001", "USB-C Charger 65W", "GaN fast charger", "Accessories", "39.00", 40, 10),
    ("ACC-002", "Wireless Mouse", "Silent clicks, 2.4 GHz", "Accessories", "24.00", 0, 8),
]

ACTIVITY = [
    ("PHN-001", -4, "sale", "Walk-in customer"),
    ("ACC-001", 20, "restock", "PO-1042 from supplier"),
    ("AUD-001", -1, "damaged", "Box crushed in transit"),
    ("LAP-001", -2, "sale", "Online order #5531"),
]


def run() -> None:
    with SessionLocal() as db:
        if db.scalar(select(func.count(Product.id))):
            print("Products already exist, skipping seed.")
            return
        ids = {}
        for sku, name, desc, cat, price, qty, reorder in PRODUCTS:
            product = crud.create_product(
                db,
                ProductCreate(
                    sku=sku,
                    name=name,
                    description=desc,
                    category=cat,
                    price=Decimal(price),
                    quantity=qty,
                    reorder_level=reorder,
                ),
            )
            ids[sku] = product.id
        for sku, change, reason, note in ACTIVITY:
            crud.adjust_stock(db, ids[sku], StockAdjust(change=change, reason=reason, note=note))
        print(f"Seeded {len(PRODUCTS)} products and {len(ACTIVITY)} stock movements.")


if __name__ == "__main__":
    run()

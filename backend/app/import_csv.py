"""Import products from a CSV file on the command line.

Usage (from the backend folder):
    python -m app.import_csv data/sample_products.csv
"""

import sys
from pathlib import Path

from app import crud, csv_io
from app.database import SessionLocal


def main(path: str) -> int:
    file = Path(path)
    if not file.is_file():
        print(f"File not found: {file}")
        return 1
    try:
        rows = csv_io.parse_products(file.read_text(encoding="utf-8-sig"))
    except csv_io.CSVImportError as exc:
        print("Nothing imported. Fix these problems and try again:")
        for error in exc.errors:
            print(f"  - {error}")
        return 1
    with SessionLocal() as db:
        result = crud.import_products(db, rows)
    print(f"Imported {file.name}: {result.created} created, {result.updated} updated.")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))

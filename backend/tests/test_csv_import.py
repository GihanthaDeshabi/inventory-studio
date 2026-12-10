from pathlib import Path

SAMPLE = Path(__file__).resolve().parents[1] / "data" / "sample_products.csv"


def upload(client, text: str):
    files = {"file": ("products.csv", text.encode("utf-8"), "text/csv")}
    return client.post("/api/products/import", files=files)


def test_import_creates_products_with_opening_stock(client):
    response = upload(
        client,
        "SKU,Name,Category,Price,Quantity,Reorder level\n"
        "new-1,Desk lamp,Home,25.50,4,2\n"
        "NEW-2,Chair,Home,80,0,1\n",
    )
    assert response.status_code == 200, response.text
    assert response.json() == {"created": 2, "updated": 0}

    products = {p["sku"]: p for p in client.get("/api/products").json()}
    assert products["NEW-1"]["price"] == 25.5
    assert products["NEW-1"]["quantity"] == 4
    reasons = [m["reason"] for m in client.get("/api/movements").json()]
    assert reasons == ["initial"]  # NEW-2 has no stock, so no movement


def test_import_updates_existing_sku_and_logs_stock_difference(client, make_product):
    product = make_product(sku="EX-1", name="Old name", price=10, quantity=10)

    response = upload(client, "sku,name,price,quantity\nEX-1,New name,12,7\n")
    assert response.json() == {"created": 0, "updated": 1}

    updated = client.get(f"/api/products/{product['id']}").json()
    assert (updated["name"], updated["price"], updated["quantity"]) == ("New name", 12.0, 7)
    latest = client.get(f"/api/products/{product['id']}/movements").json()[0]
    assert (latest["change"], latest["reason"]) == (-3, "adjustment")


def test_one_bad_row_imports_nothing(client):
    response = upload(
        client,
        "SKU,Name,Price\nOK-1,Fine,5\nBAD-1,Broken,-4\nOK-1,Duplicate,5\n",
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert "Row 3, price" in detail
    assert "Row 4: SKU OK-1 already appears on row 2" in detail
    assert client.get("/api/products").json() == []


def test_missing_required_column(client):
    response = upload(client, "SKU,Name\nA-1,No price\n")
    assert response.status_code == 422
    assert "Missing required column(s): price" in response.json()["detail"]


def test_export_then_import_round_trip(client, make_product):
    make_product(sku="RT-1", name="Round trip", description="kept", price=3, quantity=2)
    exported = client.get("/api/products/export").text

    response = upload(client, exported)
    assert response.json() == {"created": 0, "updated": 1}
    assert client.get("/api/products").json()[0]["description"] == "kept"


def test_sample_file_is_valid(client):
    response = upload(client, SAMPLE.read_text(encoding="utf-8"))
    assert response.status_code == 200, response.text
    assert response.json()["created"] == 24

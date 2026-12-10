def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_create_product_normalises_sku_and_records_opening_stock(client, make_product):
    product = make_product(sku="  lap-001 ", quantity=7)

    assert product["sku"] == "LAP-001"
    assert product["quantity"] == 7
    movements = client.get(f"/api/products/{product['id']}/movements").json()
    assert [(m["change"], m["reason"]) for m in movements] == [(7, "initial")]


def test_duplicate_sku_is_rejected(client, make_product):
    make_product(sku="DUP-1")
    response = client.post("/api/products", json={"sku": "dup-1", "name": "Again", "price": 1})
    assert response.status_code == 409
    assert "already in use" in response.json()["detail"]


def test_invalid_input_returns_422(client):
    response = client.post("/api/products", json={"sku": "X", "name": "", "price": -5})
    assert response.status_code == 422


def test_update_is_partial_and_cannot_change_quantity(client, make_product):
    product = make_product(quantity=10)
    response = client.patch(
        f"/api/products/{product['id']}", json={"price": 19.99, "quantity": 999}
    )
    body = response.json()
    assert response.status_code == 200
    assert body["price"] == 19.99
    assert body["name"] == "Test item"  # untouched
    assert body["quantity"] == 10  # quantity only changes through stock movements


def test_stock_in_and_out(client, make_product):
    product = make_product(quantity=10)
    url = f"/api/products/{product['id']}/stock"

    assert client.post(url, json={"change": 5, "reason": "restock"}).json()["quantity_after"] == 15
    assert client.post(url, json={"change": -4, "reason": "sale"}).json()["quantity_after"] == 11
    assert client.get(f"/api/products/{product['id']}").json()["quantity"] == 11


def test_cannot_sell_more_than_in_stock(client, make_product):
    product = make_product(quantity=2)
    response = client.post(
        f"/api/products/{product['id']}/stock", json={"change": -3, "reason": "sale"}
    )
    assert response.status_code == 409
    assert client.get(f"/api/products/{product['id']}").json()["quantity"] == 2


def test_reason_must_match_direction(client, make_product):
    product = make_product()
    response = client.post(
        f"/api/products/{product['id']}/stock", json={"change": 5, "reason": "sale"}
    )
    assert response.status_code == 422


def test_search_and_low_stock_filter(client, make_product):
    make_product(sku="A-1", name="Blue mug", quantity=50, reorder_level=5)
    make_product(sku="B-1", name="Red mug", quantity=2, reorder_level=5)
    make_product(sku="C-1", name="Desk lamp", quantity=1, reorder_level=5)

    assert len(client.get("/api/products", params={"search": "mug"}).json()) == 2
    low = client.get("/api/products", params={"low_stock": True}).json()
    assert {p["sku"] for p in low} == {"B-1", "C-1"}
    assert all(p["is_low_stock"] for p in low)


def test_dashboard_numbers(client, make_product):
    make_product(sku="A-1", price=10, quantity=3, reorder_level=5)  # low stock
    make_product(sku="B-1", price=2.5, quantity=0)  # out of stock

    stats = client.get("/api/dashboard").json()
    assert stats == {
        "total_products": 2,
        "total_units": 3,
        "inventory_value": 30.0,
        "low_stock_count": 2,
        "out_of_stock_count": 1,
    }


def test_delete_removes_product_and_history(client, make_product):
    product = make_product()
    assert client.delete(f"/api/products/{product['id']}").status_code == 204
    assert client.get(f"/api/products/{product['id']}").status_code == 404
    assert client.get("/api/movements").json() == []


def test_csv_export(client, make_product):
    make_product(sku="CSV-1", name="Exported", price=4, quantity=5)
    response = client.get("/api/products/export")
    assert response.headers["content-type"].startswith("text/csv")
    lines = response.text.strip().splitlines()
    assert lines[0].startswith("SKU,Name")
    assert lines[1].startswith("CSV-1,Exported")

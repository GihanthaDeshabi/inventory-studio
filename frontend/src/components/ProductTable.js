import React, { useRef } from "react";
import { exportUrl } from "../api";
import { formatMoney, formatNumber, stockLevel } from "../utils/format";
import {
  IconArrows,
  IconBox,
  IconDownload,
  IconEdit,
  IconSearch,
  IconTrash,
  IconUpload,
} from "./Icons";

const COLUMNS = [
  { key: "name", label: "Product" },
  { key: "category", label: "Category" },
  { key: "price", label: "Price" },
  { key: "quantity", label: "Stock" },
];

const STOCK_TEXT = { ok: "In stock", low: "Low", out: "Out" };

export default function ProductTable({
  products,
  loading,
  sort,
  onSort,
  search,
  onSearch,
  lowStockOnly,
  onToggleLowStock,
  onStock,
  onEdit,
  onDelete,
  onImport,
  importing,
}) {
  const fileInput = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again later
    if (file) onImport(file);
  };

  return (
    <div className="card list-card">
      <div className="card-head table-head">
        <div className="table-title">
          <h2>Products</h2>
          <span className="tag">{products.length} shown</span>
        </div>
        <div className="toolbar">
          <div className="search">
            <IconSearch />
            <input
              type="search"
              placeholder="Search name, SKU, category…"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              aria-label="Search products"
            />
          </div>
          <button
            type="button"
            className={`toggle ${lowStockOnly ? "is-on" : ""}`}
            onClick={onToggleLowStock}
            aria-pressed={lowStockOnly}
          >
            <span className="toggle-dot" />
            Low stock only
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            hidden
          />
          <button
            type="button"
            className="btn btn-light"
            onClick={() => fileInput.current?.click()}
            disabled={importing}
            title="Columns: SKU, Name, Price (required), Category, Quantity, Reorder level, Description"
          >
            <span className={importing ? "spin" : ""}>
              <IconUpload />
            </span>
            {importing ? "Importing…" : "Import CSV"}
          </button>
          <a className="btn btn-light" href={exportUrl} download>
            <IconDownload />
            Export CSV
          </a>
        </div>
      </div>

      {loading ? (
        <div className="loader">
          <span className="loader-ring" />
          Loading products…
        </div>
      ) : (
        <div className="scroll-x">
          <table className="product-table">
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    className={`sortable ${sort.field === col.key ? `sort-${sort.direction}` : ""}`}
                    onClick={() => onSort(col.key)}
                    aria-sort={sort.field === col.key ? `${sort.direction}ending` : "none"}
                  >
                    {col.label}
                  </th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const level = stockLevel(p);
                return (
                  <tr key={p.id} className={level !== "ok" ? `row-${level}` : ""}>
                    <td className="product-cell" data-label="Product">
                      <span className="product-name">{p.name}</span>
                      <span className="product-meta">
                        <span className="sku">{p.sku}</span>
                        {p.description && (
                          <span className="product-desc" title={p.description}>{p.description}</span>
                        )}
                      </span>
                    </td>
                    <td data-label="Category">
                      <span className="category-pill">{p.category}</span>
                    </td>
                    <td className="price-cell" data-label="Price">{formatMoney(p.price)}</td>
                    <td className="stock-cell" data-label="Stock">
                      <span className={`stock-badge is-${level}`}>
                        {formatNumber(p.quantity)}
                        <span className="stock-text">{STOCK_TEXT[level]}</span>
                      </span>
                      <span className="reorder-hint">Reorder at {p.reorder_level}</span>
                    </td>
                    <td className="actions-cell">
                      <div className="row-actions">
                        <button className="btn btn-stock" onClick={() => onStock(p)}>
                          <IconArrows />
                          Stock
                        </button>
                        <button className="btn btn-edit" onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`}>
                          <IconEdit />
                          <span className="btn-text">Edit</span>
                        </button>
                        <button className="btn btn-delete" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`}>
                          <IconTrash />
                          <span className="btn-text">Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty">
                    <span className="empty-icon">
                      <IconBox />
                    </span>
                    {search || lowStockOnly
                      ? "No products match your filters."
                      : "No products yet. Add your first one above."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

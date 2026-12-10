import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as api from "./api";
import "./App.css";
import ActivityFeed from "./components/ActivityFeed";
import { BrandMark, IconAlert, IconCheck, IconRefresh } from "./components/Icons";
import ProductForm from "./components/ProductForm";
import ProductTable from "./components/ProductTable";
import StatCards from "./components/StatCards";
import StockModal from "./components/StockModal";
import useDebounce from "./utils/useDebounce";

const NUMERIC_FIELDS = new Set(["price", "quantity"]);

export default function App() {
  // ----- Server data -----
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [movements, setMovements] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connected, setConnected] = useState(true);

  // ----- UI state -----
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sort, setSort] = useState({ field: "name", direction: "asc" });
  const [editing, setEditing] = useState(null);
  const [stockTarget, setStockTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const debouncedSearch = useDebounce(search);
  const requestId = useRef(0);

  const notify = useCallback((type, text) => setToast({ type, text, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Load everything the screen needs in parallel.
  const loadAll = useCallback(async () => {
    const thisRequest = ++requestId.current;
    setSyncing(true);
    try {
      const [productList, dashboard, activity] = await Promise.all([
        api.getProducts({
          search: debouncedSearch.trim() || undefined,
          low_stock: lowStockOnly || undefined,
        }),
        api.getDashboard(),
        api.getMovements(8),
      ]);
      // Ignore stale responses (e.g. an older search that finished last).
      if (thisRequest !== requestId.current) return;
      setProducts(productList);
      setStats(dashboard);
      setMovements(activity);
      setConnected(true);
    } catch (err) {
      if (thisRequest !== requestId.current) return;
      setConnected(false);
      notify("error", api.getErrorMessage(err, "Failed to load inventory"));
    } finally {
      if (thisRequest === requestId.current) {
        setSyncing(false);
        setInitialLoading(false);
      }
    }
  }, [debouncedSearch, lowStockOnly, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // ----- Derived data -----
  const sortedProducts = useMemo(() => {
    const { field, direction } = sort;
    const factor = direction === "asc" ? 1 : -1;
    // Copy before sorting: Array.sort mutates, and React state must never be mutated.
    return [...products].sort((a, b) => {
      const av = NUMERIC_FIELDS.has(field) ? Number(a[field]) : String(a[field]).toLowerCase();
      const bv = NUMERIC_FIELDS.has(field) ? Number(b[field]) : String(b[field]).toLowerCase();
      return av < bv ? -factor : av > bv ? factor : 0;
    });
  }, [products, sort]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category))].sort(),
    [products]
  );

  // ----- Actions -----
  const handleSort = (field) =>
    setSort((s) => ({
      field,
      direction: s.field === field && s.direction === "asc" ? "desc" : "asc",
    }));

  // Wraps every write: shows a toast, refreshes data, returns true on success.
  const runAction = async (action, successText) => {
    setSaving(true);
    try {
      await action();
      notify("success", successText);
      await loadAll();
      return true;
    } catch (err) {
      notify("error", api.getErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (payload) => {
    if (editing) {
      const ok = await runAction(
        () => api.updateProduct(editing.id, payload),
        `${payload.name} updated`
      );
      if (ok) setEditing(null);
      return ok;
    }
    return runAction(() => api.createProduct(payload), `${payload.name} added`);
  };

  const handleDelete = (product) => {
    const ok = window.confirm(
      `Delete "${product.name}" (${product.sku})?\nIts stock history will be removed too.`
    );
    if (!ok) return;
    if (editing?.id === product.id) setEditing(null);
    runAction(() => api.deleteProduct(product.id), `${product.name} deleted`);
  };

  const handleStock = (product, data) =>
    runAction(
      () => api.adjustStock(product.id, data),
      `${data.change > 0 ? "+" : ""}${data.change} ${product.name}`
    );

  const handleImport = async (file) => {
    setSaving(true);
    try {
      const { created, updated } = await api.importProducts(file);
      notify("success", `Imported ${file.name}: ${created} new, ${updated} updated`);
      await loadAll();
    } catch (err) {
      notify("error", api.getErrorMessage(err, "Import failed"));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (product) => {
    setEditing(product);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app-bg">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-badge">
              <BrandMark />
            </span>
            <h1>
              Inventory <span>Studio</span>
            </h1>
          </div>
          <div className="top-actions">
            <span className={`status-dot ${syncing ? "is-busy" : ""} ${connected ? "" : "is-down"}`}>
              {syncing ? "Syncing" : connected ? "Connected" : "Offline"}
            </span>
            <button className="btn btn-light" onClick={loadAll} disabled={syncing}>
              <span className={syncing ? "spin" : ""}>
                <IconRefresh />
              </span>
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="page-head">
          <span className="eyebrow">Inventory</span>
          <h2 className="page-title">
            Stock <em>overview</em>
          </h2>
          <p className="page-sub">
            Track products, record every stock movement and catch low stock before it runs out.
          </p>
        </section>

        <StatCards stats={stats} onShowLowStock={() => setLowStockOnly(true)} />

        <div className="content-grid">
          <ProductForm
            editing={editing}
            categories={categories}
            saving={saving}
            onSubmit={handleSave}
            onCancel={() => setEditing(null)}
          />

          <ActivityFeed movements={movements} />

          <ProductTable
            products={sortedProducts}
            loading={initialLoading}
            sort={sort}
            onSort={handleSort}
            search={search}
            onSearch={setSearch}
            lowStockOnly={lowStockOnly}
            onToggleLowStock={() => setLowStockOnly((v) => !v)}
            onStock={setStockTarget}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onImport={handleImport}
            importing={saving}
          />
        </div>
      </main>

      {stockTarget && (
        <StockModal
          product={stockTarget}
          saving={saving}
          onSubmit={handleStock}
          onClose={() => setStockTarget(null)}
        />
      )}

      {toast && (
        <div key={toast.id} className={`toast is-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
          {toast.type === "error" ? <IconAlert /> : <IconCheck />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

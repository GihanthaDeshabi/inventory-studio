import React, { useEffect, useState } from "react";
import { IconCheck, IconPlus } from "./Icons";

const EMPTY = {
  sku: "",
  name: "",
  category: "",
  price: "",
  quantity: "",
  reorder_level: "5",
  description: "",
};

const toForm = (p) => ({
  sku: p.sku,
  name: p.name,
  category: p.category,
  price: String(p.price),
  quantity: String(p.quantity),
  reorder_level: String(p.reorder_level),
  description: p.description,
});

const Field = ({ label, hint, className = "", children }) => (
  <label className={`field ${className}`}>
    <span className="field-label">
      {label}
      {hint && <span className="field-hint">{hint}</span>}
    </span>
    {children}
  </label>
);

export default function ProductForm({ editing, categories, saving, onSubmit, onCancel }) {
  const [form, setForm] = useState(EMPTY);

  // Load the product into the form when editing starts; clear it when editing ends.
  useEffect(() => {
    setForm(editing ? toForm(editing) : EMPTY);
  }, [editing]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      sku: form.sku,
      name: form.name,
      category: form.category || "General",
      price: Number(form.price),
      reorder_level: Number(form.reorder_level || 0),
      description: form.description,
    };
    // Opening stock is only sent on create; after that, use stock in/out.
    if (!editing) payload.quantity = Number(form.quantity || 0);
    const ok = await onSubmit(payload);
    if (ok && !editing) setForm(EMPTY);
  };

  return (
    <div className="card form-card">
      <div className="card-head">
        <h2>{editing ? "Edit product" : "Add product"}</h2>
        {editing && <span className="tag tag-gold">Editing {editing.sku}</span>}
      </div>

      <form onSubmit={handleSubmit} className="product-form">
        <Field label="SKU" hint="Unique code" className="f-2">
          <input name="sku" placeholder="LAP-001" value={form.sku} onChange={handleChange}
            required minLength={2} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_\-]*"
            title="Letters, numbers, dashes or underscores" autoComplete="off" />
        </Field>
        <Field label="Name" className="f-4">
          <input name="name" placeholder="Laptop Pro 14" value={form.name} onChange={handleChange}
            required maxLength={120} />
        </Field>
        <Field label="Category" className="f-2">
          <input name="category" placeholder="General" value={form.category} onChange={handleChange}
            list="category-options" maxLength={60} autoComplete="off" />
          <datalist id="category-options">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
        <Field label="Price" className="f-2">
          <input type="number" name="price" placeholder="0.00" value={form.price}
            onChange={handleChange} required min="0" step="0.01" />
        </Field>
        <Field label="Reorder at" hint="Alert level" className="f-2">
          <input type="number" name="reorder_level" placeholder="5" value={form.reorder_level}
            onChange={handleChange} min="0" step="1" />
        </Field>
        {!editing && (
          <Field label="Opening stock" className="f-2">
            <input type="number" name="quantity" placeholder="0" value={form.quantity}
              onChange={handleChange} min="0" step="1" />
          </Field>
        )}
        <Field label="Description" className={editing ? "f-6" : "f-4"}>
          <input name="description" placeholder="Short description (optional)"
            value={form.description} onChange={handleChange} maxLength={1000} />
        </Field>

        <div className="form-actions">
          <button className="btn" type="submit" disabled={saving}>
            {editing ? <IconCheck /> : <IconPlus />}
            {editing ? "Save changes" : "Add product"}
          </button>
          {editing && (
            <button className="btn btn-secondary" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

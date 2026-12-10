import React, { useEffect, useState } from "react";
import { formatNumber, REASON_LABELS } from "../utils/format";
import { IconClose, IconMinus, IconPlus } from "./Icons";

const REASONS = {
  in: ["restock", "return", "adjustment"],
  out: ["sale", "damaged", "adjustment"],
};

export default function StockModal({ product, saving, onSubmit, onClose }) {
  const [direction, setDirection] = useState("in");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("restock");
  const [note, setNote] = useState("");

  // Close on Escape, like any native dialog.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const switchDirection = (dir) => {
    setDirection(dir);
    setReason(REASONS[dir][0]);
  };

  const qty = Math.max(0, parseInt(amount, 10) || 0);
  const change = direction === "in" ? qty : -qty;
  const after = product.quantity + change;
  const invalid = qty === 0 || after < 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (invalid) return;
    const ok = await onSubmit(product, { change, reason, note: note.trim() });
    if (ok) onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="stock-title">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Stock movement</span>
            <h2 id="stock-title">{product.name}</h2>
            <span className="sku">{product.sku}</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="segmented" role="tablist">
            <button type="button" role="tab" aria-selected={direction === "in"}
              className={direction === "in" ? "is-active is-in" : ""} onClick={() => switchDirection("in")}>
              <IconPlus /> Stock in
            </button>
            <button type="button" role="tab" aria-selected={direction === "out"}
              className={direction === "out" ? "is-active is-out" : ""} onClick={() => switchDirection("out")}>
              <IconMinus /> Stock out
            </button>
          </div>

          <div className="modal-grid">
            <label className="field">
              <span className="field-label">Quantity</span>
              <input type="number" min="1" step="1" value={amount} autoFocus required
                onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </label>
            <label className="field">
              <span className="field-label">Reason</span>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS[direction].map((r) => (
                  <option key={r} value={r}>{REASON_LABELS[r]}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span className="field-label">
              Note <span className="field-hint">Optional, e.g. order or invoice number</span>
            </span>
            <input value={note} maxLength={255} onChange={(e) => setNote(e.target.value)}
              placeholder="PO-1042" />
          </label>

          <div className={`stock-preview ${after < 0 ? "is-error" : ""}`}>
            <div>
              <span className="preview-label">Current</span>
              <span className="preview-value">{formatNumber(product.quantity)}</span>
            </div>
            <span className={`preview-change ${change < 0 ? "is-out" : "is-in"}`}>
              {change >= 0 ? "+" : "−"}
              {formatNumber(Math.abs(change))}
            </span>
            <div>
              <span className="preview-label">After</span>
              <span className="preview-value">{after < 0 ? "—" : formatNumber(after)}</span>
            </div>
          </div>
          {after < 0 && (
            <p className="form-error">Only {product.quantity} in stock, so you can't remove {qty}.</p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn" disabled={saving || invalid}>
              Record movement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

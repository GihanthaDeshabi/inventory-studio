import React from "react";
import { formatMoney, formatNumber } from "../utils/format";
import { IconAlert, IconBox, IconCoins, IconLayers } from "./Icons";

export default function StatCards({ stats, onShowLowStock }) {
  const s = stats || {};
  const cards = [
    { label: "Products", value: formatNumber(s.total_products), icon: <IconBox size={18} /> },
    { label: "Units in stock", value: formatNumber(s.total_units), icon: <IconLayers /> },
    { label: "Inventory value", value: formatMoney(s.inventory_value), icon: <IconCoins />, accent: true },
    {
      label: "Needs reorder",
      value: formatNumber(s.low_stock_count),
      hint: s.out_of_stock_count ? `${s.out_of_stock_count} out of stock` : "All items stocked",
      icon: <IconAlert size={18} />,
      warn: s.low_stock_count > 0,
      onClick: onShowLowStock,
    },
  ];

  return (
    <section className="stat-grid" aria-label="Inventory summary">
      {cards.map((c) => {
        const Tag = c.onClick ? "button" : "div";
        return (
          <Tag
            key={c.label}
            className={`stat-card ${c.accent ? "is-accent" : ""} ${c.warn ? "is-warn" : ""}`}
            onClick={c.onClick}
            type={c.onClick ? "button" : undefined}
          >
            <span className="stat-icon">{c.icon}</span>
            <span className="stat-label">{c.label}</span>
            <span className="stat-value">{stats ? c.value : "—"}</span>
            {c.hint && stats && <span className="stat-hint">{c.hint}</span>}
          </Tag>
        );
      })}
    </section>
  );
}

const CURRENCY = process.env.REACT_APP_CURRENCY || "USD";

const moneyFormat = new Intl.NumberFormat(undefined, { style: "currency", currency: CURRENCY });
const numberFormat = new Intl.NumberFormat();

export const formatMoney = (value) => moneyFormat.format(Number(value || 0));
export const formatNumber = (value) => numberFormat.format(Number(value || 0));

export function timeAgo(isoDate) {
  const seconds = Math.round((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

export const REASON_LABELS = {
  initial: "Opening stock",
  restock: "Restock",
  return: "Customer return",
  sale: "Sale",
  damaged: "Damaged / lost",
  adjustment: "Stock-take adjustment",
};

// "ok" | "low" | "out": drives the colour of stock badges.
export function stockLevel(product) {
  if (product.quantity === 0) return "out";
  return product.is_low_stock ? "low" : "ok";
}

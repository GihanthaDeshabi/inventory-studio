// All communication with the backend lives here.
// Components call these functions and never build URLs themselves.
import axios from "axios";

export const API_URL = process.env.REACT_APP_API_URL || "http://localhost:8000/api";

const api = axios.create({ baseURL: API_URL, timeout: 10000 });

export const getProducts = (params) => api.get("/products", { params }).then((r) => r.data);
export const createProduct = (data) => api.post("/products", data).then((r) => r.data);
export const updateProduct = (id, data) => api.patch(`/products/${id}`, data).then((r) => r.data);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
export const adjustStock = (id, data) => api.post(`/products/${id}/stock`, data).then((r) => r.data);
export const getDashboard = () => api.get("/dashboard").then((r) => r.data);
export const getMovements = (limit = 8) =>
  api.get("/movements", { params: { limit } }).then((r) => r.data);

export const exportUrl = `${API_URL}/products/export`;

// Files are sent as multipart/form-data; the browser sets the boundary header itself.
export const importProducts = (file) => {
  const form = new FormData();
  form.append("file", file);
  return api.post("/products/import", form, { timeout: 60000 }).then((r) => r.data);
};

// Turn any API error into one readable sentence for the user.
export function getErrorMessage(err, fallback = "Something went wrong") {
  if (!err.response) return "Cannot reach the server. Is the API running?";
  const detail = err.response.data?.detail;
  if (typeof detail === "string") return detail;
  // FastAPI validation errors (422) arrive as a list: [{ loc, msg }, ...]
  if (Array.isArray(detail) && detail.length) {
    const { loc = [], msg = fallback } = detail[0];
    const field = loc[loc.length - 1];
    const text = msg.replace(/^Value error, /, "");
    return field && field !== "body" ? `${field}: ${text}` : text;
  }
  return fallback;
}

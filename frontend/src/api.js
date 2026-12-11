import axios from "axios";

// Set VITE_API_URL in Vercel to point at another backend; defaults to the live one.
export const API_BASE = import.meta.env.VITE_API_URL || "https://food-bridge-l9sv.onrender.com/api";

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const photoUrl = (donation) =>
  donation?.hasPhoto ? `${API_BASE}/donations/${donation._id}/photo` : null;

export default api;

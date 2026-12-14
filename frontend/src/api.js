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

// A suspended account is signed out straight away and sent to the login page.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 403 && err.response?.data?.suspended && localStorage.getItem("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (typeof window !== "undefined") window.location.assign("/login?suspended=1");
    }
    return Promise.reject(err);
  }
);

export const photoUrl = (donation) =>
  donation?.hasPhoto ? `${API_BASE}/donations/${donation._id}/photo` : null;

export default api;

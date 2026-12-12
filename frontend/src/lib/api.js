import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gather-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function shouldExpireSession(error) {
  const url = error.config?.url ?? "";
  const isAuthRequest = /\/auth\/(login|register)\/?$/.test(url);
  return error.response?.status === 401 && !isAuthRequest;
}

api.interceptors.response.use((response) => response, (error) => {
  if (shouldExpireSession(error) && typeof window !== "undefined") {
    window.dispatchEvent(new Event("gather:unauthorized"));
  }
  return Promise.reject(error);
});

export function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? "Something went wrong. Please try again.";
}

export default api;

import axios, { AxiosError } from "axios";
import type { ApiError } from "../types";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp("(^|;\\s*)" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
}

api.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    const csrf = readCookie("csrf_access_token");
    if (csrf) config.headers["X-CSRF-TOKEN"] = csrf;
  }
  return config;
});

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const ax = err as AxiosError<ApiError>;
    if (ax.response?.data?.error?.message) return ax.response.data.error.message;
    if (ax.message) return ax.message;
  }
  if (err instanceof Error) return err.message;
  return "Something went wrong. Please try again.";
}
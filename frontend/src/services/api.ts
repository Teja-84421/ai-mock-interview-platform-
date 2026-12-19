import axios, { AxiosError } from "axios";
import { supabase } from "../lib/supabase";

export const api = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:5000/api",
  timeout: 120_000,
});

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

api.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) config.headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError) => {
    if (error.response?.status === 401) unauthorizedHandler?.();
    return Promise.reject(error);
  },
);

interface ApiErrorBody { error?: { code?: string; message?: string; details?: { field: string; message: string }[] } }

export function getErrorCode(err: unknown): string | undefined {
  return axios.isAxiosError<ApiErrorBody>(err) ? err.response?.data?.error?.code : undefined;
}

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) {
      return err.code === "ECONNABORTED"
        ? "The request took too long. Please try again."
        : "Cannot reach the server. Check your connection and that the backend is running.";
    }
    const e = err.response.data?.error;
    if (e?.details?.length) return `${e.message ?? "Invalid data"}: ${e.details.map((d) => `${d.field} ${d.message}`).join("; ")}`;
    if (e?.message) return e.message;
    return `Request failed (HTTP ${err.response.status}).`;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** Unwraps the backend's { data, meta } envelope. */
export async function get<T>(url: string, params?: object): Promise<T> {
  return (await api.get<{ data: T }>(url, { params })).data.data;
}
export async function send<T>(method: "post" | "put" | "patch" | "delete", url: string, body?: unknown): Promise<T> {
  return (await api.request<{ data: T }>({ method, url, data: body })).data.data;
}
export async function getPage<T>(url: string, params?: object) {
  const res = await api.get<{ data: T[]; meta: { page: number; page_size: number; total: number; total_pages: number } }>(url, { params });
  return { items: res.data.data, ...res.data.meta };
}

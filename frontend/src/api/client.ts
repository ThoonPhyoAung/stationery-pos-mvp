import type {
  AuthTokens,
  Category,
  CheckoutPayload,
  Product,
  ProductInput,
  ProductQueryParams,
  ReportQueryParams,
  Sale,
  SalesQueryParams,
  SalesReport,
} from "../types/api";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

const ACCESS_TOKEN_KEY = "pos_access_token";
const REFRESH_TOKEN_KEY = "pos_refresh_token";

type AuthExpiredListener = () => void;
let authExpiredListener: AuthExpiredListener | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAuthExpiredListener(listener: AuthExpiredListener | null): void {
  authExpiredListener = listener;
}

export function getStoredTokens(): { access: string | null; refresh: string | null } {
  try {
    return {
      access: localStorage.getItem(ACCESS_TOKEN_KEY),
      refresh: localStorage.getItem(REFRESH_TOKEN_KEY),
    };
  } catch {
    return { access: null, refresh: null };
  }
}

export function setStoredTokens(tokens: AuthTokens): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
}

export function updateStoredAccessToken(access: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, access);
}

export function clearStoredTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data) return fallback;
  if (typeof data === "string") return data;

  if (Array.isArray(data)) {
    const messages = data
      .map((item) => extractErrorMessage(item, ""))
      .filter(Boolean);
    return messages.length ? messages.join(" ") : fallback;
  }

  if (typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string" && record.detail.trim()) {
      return record.detail;
    }
    const parts: string[] = [];
    for (const [key, val] of Object.entries(record)) {
      const msg = extractErrorMessage(val, "");
      if (msg) {
        const label = key.replace(/_/g, " ");
        parts.push(`${label}: ${msg}`);
      }
    }
    if (parts.length > 0) return parts.join(" ");
  }

  return fallback;
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!params) return url;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${url}?${qs}` : url;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { refresh } = getStoredTokens();
    if (!refresh) return null;

    try {
      const res = await fetch(buildUrl("/auth/refresh/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });

      if (!res.ok) return null;
      const data = (await parseJsonSafe(res)) as { access?: string; refresh?: string } | null;
      if (!data?.access) return null;

      updateStoredAccessToken(data.access);
      if (data.refresh) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh);
      }
      return data.access;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
  _retried?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, params, skipAuth = false, _retried = false, headers: customHeaders, ...rest } = options;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    const { access } = getStoredTokens();
    if (access) {
      headers.set("Authorization", `Bearer ${access}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      ...rest,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check your connection and try again.",
      0,
    );
  }

  if (response.status === 401 && !skipAuth && !_retried) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return request<T>(path, { ...options, _retried: true });
    }
    clearStoredTokens();
    authExpiredListener?.();
    throw new ApiError("Session expired. Please sign in again.", 401);
  }

  const data = await parseJsonSafe(response);

  if (!response.ok) {
    const fallback =
      response.status === 401
        ? "Invalid username or password."
        : response.status === 404
          ? "Requested record was not found."
          : `Request failed (${response.status}).`;
    throw new ApiError(extractErrorMessage(data, fallback), response.status, data);
  }

  return data as T;
}

export const authApi = {
  login: (username: string, password: string) =>
    request<AuthTokens>("/auth/login/", {
      method: "POST",
      body: { username, password },
      skipAuth: true,
    }),

  refresh: (refresh: string) =>
    request<{ access: string; refresh?: string }>("/auth/refresh/", {
      method: "POST",
      body: { refresh },
      skipAuth: true,
    }),
};

export const inventoryApi = {
  listCategories: () => request<Category[]>("/inventory/categories/"),

  createCategory: (name: string) =>
    request<Category>("/inventory/categories/", {
      method: "POST",
      body: { name },
    }),

  listProducts: (params?: ProductQueryParams) =>
    request<Product[]>("/inventory/products/", {
      params: params
        ? {
            search: params.search,
            category: params.category,
            low_stock: params.low_stock ? "true" : undefined,
            include_inactive: params.include_inactive ? "true" : undefined,
          }
        : undefined,
    }),

  createProduct: (payload: ProductInput) =>
    request<Product>("/inventory/products/", {
      method: "POST",
      body: payload,
    }),

  updateProduct: (id: number, payload: Partial<ProductInput>) =>
    request<Product>(`/inventory/products/${id}/`, {
      method: "PATCH",
      body: payload,
    }),

  deleteProduct: (id: number) =>
    request<null>(`/inventory/products/${id}/`, {
      method: "DELETE",
    }),

  restockProduct: (id: number, quantity: number) =>
    request<Product>(`/inventory/products/${id}/restock/`, {
      method: "POST",
      body: { quantity },
    }),
};

export const salesApi = {
  checkout: (payload: CheckoutPayload) =>
    request<Sale>("/sales/checkout/", {
      method: "POST",
      body: payload,
    }),

  listSales: (params?: SalesQueryParams) =>
    request<Sale[]>("/sales/", {
      params: params
        ? {
            status: params.status,
            date: params.date,
            month: params.month,
            year: params.year,
          }
        : undefined,
    }),

  markPaid: (saleId: number) =>
    request<Sale>(`/sales/${saleId}/mark-paid/`, {
      method: "POST",
    }),

  getReport: (params: ReportQueryParams) =>
    request<SalesReport>("/sales/report/", {
      params: {
        period: params.period,
        date: params.date,
        month: params.month,
        year: params.year,
      },
    }),
};

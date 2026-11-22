import { parseProducts, type Product } from "@/lib/contracts/products";
import type { AuthUser, RecordInput, RecordRow, Site } from "@/lib/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "include",
    headers: {
      "x-site-request": "1",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => null)) as { error?: string } | T | null;
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && data.error
        ? data.error
        : `Request failed (${response.status})`;
    throw new ApiError(response.status, message);
  }
  return data as T;
}

export const api = {
  site: () => request<Site>("GET", "/api/site"),
  list: () => request<RecordRow[]>("GET", "/api/records"),
  get: (id: number) => request<RecordRow>("GET", `/api/records/${id}`),
  session: () => request<AuthUser | null>("GET", "/api/session"),
  login: (email: string, password: string) =>
    request<AuthUser>("POST", "/api/login", { email, password }),
  logout: () => request<null>("POST", "/api/logout"),
  create: (input: RecordInput) => request<RecordRow>("POST", "/api/manage", input),
  update: (id: number, input: RecordInput & { revision: number }) =>
    request<RecordRow>("PUT", `/api/manage/${id}`, input),
  remove: (id: number, revision: number) =>
    request<null>("DELETE", `/api/manage/${id}`, { revision }),

  products: async (): Promise<Product[]> => parseProducts(await request<unknown>("GET", "/api/products")),
  metrics: () => request<unknown>("GET", "/api/metrics"),
  chat: () => request<unknown>("GET", "/api/chat"),
  sendChat: (text: string) => request<unknown>("POST", "/api/chat", { text }),
};

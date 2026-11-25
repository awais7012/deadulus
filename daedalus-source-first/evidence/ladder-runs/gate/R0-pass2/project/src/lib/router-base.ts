/** The router base for this build, normalised: "/" at the root, "/p3" (no trailing slash) under a base. */
export function routerBase(raw?: string): string {
  const value = raw ?? (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
  if (!value || value === "/") return "/";
  return "/" + value.replace(/^\/+|\/+$/g, "");
}

/** Join a route path onto a base, for hrefs built outside the router (assets, manual links). */
export function withBase(to: string, base: string): string {
  const prefix = base === "/" ? "" : base;
  const path = to.startsWith("/") ? to : `/${to}`;
  return `${prefix}${path}`;
}

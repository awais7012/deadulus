// Frozen cart primitive — the only place cart state is defined. No component owns cart state.
// Persisted in localStorage under a namespaced, versioned key; malformed storage is tolerated (empty cart).
export type CartLine = {
  id: string; name: string; price: number; size?: string; qty: number; image?: string;
};

export const CART_KEY = "daedalus.shirt-shop.cart.v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const isLine = (v: unknown): v is CartLine => {
  if (!v || typeof v !== "object") return false;
  const l = v as Record<string, unknown>;
  return typeof l.id === "string" && l.id.length > 0
    && typeof l.name === "string"
    && typeof l.price === "number" && Number.isFinite(l.price) && l.price >= 0
    && typeof l.qty === "number" && Number.isInteger(l.qty) && l.qty > 0
    && (l.size === undefined || typeof l.size === "string");
};

/** Parse a stored cart, dropping anything that is not a well-formed line. Never throws. */
export function parseCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isLine) : [];
  } catch {
    return [];
  }
}

export function loadCart(storage: StorageLike | undefined): CartLine[] {
  if (!storage) return [];
  try { return parseCart(storage.getItem(CART_KEY)); } catch { return []; }
}

export function saveCart(storage: StorageLike | undefined, lines: CartLine[]): void {
  if (!storage) return;
  try { storage.setItem(CART_KEY, JSON.stringify(lines)); } catch { /* quota/denied: keep in memory */ }
}

export const sameLine = (line: CartLine, id: string, size?: string): boolean =>
  line.id === id && (line.size ?? "") === (size ?? "");

export function addItem(lines: CartLine[], item: Omit<CartLine, "qty"> & { qty?: number }): CartLine[] {
  const qty = Math.max(1, Math.trunc(item.qty ?? 1));
  const index = lines.findIndex((line) => sameLine(line, item.id, item.size));
  if (index >= 0) {
    const next = [...lines];
    next[index] = { ...next[index], qty: next[index].qty + qty };
    return next;
  }
  return [...lines, { id: item.id, name: item.name, price: item.price, size: item.size, qty, image: item.image }];
}

export function removeItem(lines: CartLine[], id: string, size?: string): CartLine[] {
  return lines.filter((line) => !sameLine(line, id, size));
}

export function setQuantity(lines: CartLine[], id: string, size: string | undefined, qty: number): CartLine[] {
  const next = Math.trunc(qty);
  if (!Number.isFinite(next) || next <= 0) return removeItem(lines, id, size);
  return lines.map((line) => (sameLine(line, id, size) ? { ...line, qty: next } : line));
}

export function clearCart(): CartLine[] { return []; }

export function summarise(lines: CartLine[]): { count: number; total: number } {
  return {
    count: lines.reduce((n, line) => n + line.qty, 0),
    total: Math.round(lines.reduce((n, line) => n + line.price * line.qty, 0) * 100) / 100,
  };
}

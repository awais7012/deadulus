import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addItem, clearCart, loadCart, removeItem, saveCart, setQuantity, summarise, type CartLine, type StorageLike } from "./cart-core";

export interface CartApi {
  lines: CartLine[];
  count: number;
  total: number;
  add(item: Omit<CartLine, "qty"> & { qty?: number }): void;
  remove(id: string, size?: string): void;
  setQuantity(id: string, size: string | undefined, qty: number): void;
  clear(): void;
}

const CartContext = createContext<CartApi | null>(null);

function browserStorage(): StorageLike | undefined {
  try { return typeof window !== "undefined" ? window.localStorage : undefined; } catch { return undefined; }
}

export function CartProvider({ children, storage }: { children: ReactNode; storage?: StorageLike }) {
  const target = useMemo(() => storage ?? browserStorage(), [storage]);
  const [lines, setLines] = useState<CartLine[]>(() => loadCart(target));

  useEffect(() => { saveCart(target, lines); }, [target, lines]);

  const api = useMemo<CartApi>(() => {
    const { count, total } = summarise(lines);
    return {
      lines, count, total,
      add: (item) => setLines((current) => addItem(current, item)),
      remove: (id, size) => setLines((current) => removeItem(current, id, size)),
      setQuantity: (id, size, qty) => setLines((current) => setQuantity(current, id, size, qty)),
      clear: () => setLines(clearCart()),
    };
  }, [lines]);

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside <CartProvider> — mount it once in main.tsx");
  return value;
}

/** Test/SSR helper: the same API over a plain array (no React), used by the unit tests. */
export function createCartApi(storage: StorageLike | undefined, initial = loadCart(storage)): CartApi {
  let lines = initial;
  const emit = () => { const { count, total } = summarise(lines); return { lines, count, total }; };
  return {
    get lines() { return lines; },
    get count() { return summarise(lines).count; },
    get total() { return summarise(lines).total; },
    add(item) { lines = addItem(lines, item); saveCart(storage, lines); },
    remove(id, size) { lines = removeItem(lines, id, size); saveCart(storage, lines); },
    setQuantity(id, size, qty) { lines = setQuantity(lines, id, size, qty); saveCart(storage, lines); },
    clear() { lines = clearCart(); saveCart(storage, lines); },
    ...({} as Record<string, never>),
  } as CartApi;
}

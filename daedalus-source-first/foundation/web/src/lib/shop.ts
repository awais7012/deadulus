// Controller-owned data hook for the generated shop (Phase 5: mount config + data binding).
// The model receives this typed object and never re-implements it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { DetailItem } from "@/components/blocks/product-detail/product-detail";
import { toDetailItem } from "@/components/blocks/product-detail/adapter";
import { api } from "@/lib/api";
import type { Product } from "@/lib/contracts/products";
import { checkCompatibility, type CompatibilityResult } from "@/lib/semantics";

export type ShopStatus = "loading" | "ready" | "error";

export interface ShopLink {
  label: string;
  href: string;
}

export interface ShopSite {
  name: string;
  status: ShopStatus;
  error: string | null;
  reload: () => void;
  items: Product[];
  detail: DetailItem | null;
  select: (product: Product) => void;
  closeDetail: () => void;
  add: (product: Product) => void;
  addDetail: (item: DetailItem) => void;
  added: number;
  compatibility: CompatibilityResult;
  goToCatalogue: () => void;
  links: ShopLink[];
}

const LINKS: ShopLink[] = [
  { label: "Collection", href: "#catalogue" },
  { label: "The studio", href: "#story" },
];

export function useShopSite(): ShopSite {
  const [items, setItems] = useState<Product[]>([]);
  const [status, setStatus] = useState<ShopStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [added, setAdded] = useState(0);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setItems(await api.products());
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the collection");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const compatibility = useMemo(
    () => checkCompatibility("block.product-catalogue", items.map((row) => ({ id: row.id, name: row.name, category: row.category, description: row.description }))),
    [items],
  );

  const add = useCallback((product: Product) => {
    setAdded((n) => n + 1);
    toast.success(`Added ${product.name}`);
  }, []);

  const addDetail = useCallback((item: DetailItem) => {
    setAdded((n) => n + 1);
    toast.success(`Added ${item.title}`);
  }, []);

  const select = useCallback((product: Product) => {
    try {
      setDetail(toDetailItem(product));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "That piece is unavailable");
    }
  }, []);

  const closeDetail = useCallback(() => setDetail(null), []);

  const goToCatalogue = useCallback(() => {
    const target = document.getElementById("catalogue");
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  return {
    name: "Kiln & Co.",
    status,
    error,
    reload,
    items,
    detail,
    select,
    closeDetail,
    add,
    addDetail,
    added,
    compatibility,
    goToCatalogue,
    links: LINKS,
  };
}

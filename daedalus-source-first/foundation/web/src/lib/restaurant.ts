// Controller-owned typed data hook for the restaurant site milestone (M1).
// The model never touches this file: it receives the returned `RestaurantSite` object and may only
// call its typed members. All data comes from the real Express + MySQL catalogue API.
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { toConveyorDishes } from "@/components/blocks/sushi-conveyor/adapter";
import type { DetailItem } from "@/components/blocks/product-detail/product-detail";
import { toDetailItem } from "@/components/blocks/product-detail/adapter";
import { api } from "@/lib/api";
import type { Product } from "@/lib/contracts/products";

export type RestaurantStatus = "loading" | "ready" | "error";

export interface DetailAction {
  label: string;
  onActivate: (item: DetailItem) => void;
}

export interface SiteLink {
  label: string;
  href: string;
}

export interface RestaurantSite {
  /** Restaurant identity owned by the controller. */
  name: string;
  /** "loading" while the catalogue request is in flight, "error" if it failed, "ready" when loaded. */
  status: RestaurantStatus;
  /** Error message when status === "error", otherwise null. */
  error: string | null;
  /** Re-run the catalogue request (used by error-state retry). */
  reload: () => void;
  /** Live dishes adapted from MySQL; one plate per product. */
  dishes: ConveyorDish[];
  /** The dish currently shown in the detail panel, or null. */
  detail: DetailItem | null;
  /** Open the detail panel for a plate (called from the menu). */
  inspect: (dish: ConveyorDish) => void;
  /** Close the detail panel. */
  closeDetail: () => void;
  /** Action passed to ProductDetail; adds the dish to the local order (presentation scope). */
  detailAction: DetailAction;
  /** Number of dishes added in this session (presentation only — no server mutation). */
  ordered: number;
  /** Smooth-scroll to the menu section (id="menu"). */
  goToMenu: () => void;
  /** In-page navigation targets owned by the controller. */
  links: SiteLink[];
  /** Whether the compact/mobile navigation is open (controller-owned UI state). */
  menuOpen: boolean;
  /** Toggle the compact/mobile navigation. */
  toggleMenu: () => void;
}

const RESTAURANT_NAME = "Ember & Oak";

const LINKS: SiteLink[] = [
  { label: "Menu", href: "#menu" },
  { label: "Our story", href: "#story" },
  { label: "Visit", href: "#visit" },
];

export function useRestaurantSite(): RestaurantSite {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<RestaurantStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [ordered, setOrdered] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setProducts(await api.products());
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the menu");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dishes = useMemo(() => {
    try {
      return toConveyorDishes(products);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the menu");
      return [];
    }
  }, [products]);

  const byId = useMemo(() => new Map(products.map((p) => [String(p.id), p])), [products]);

  const inspect = useCallback(
    (dish: ConveyorDish) => {
      const product = byId.get(String(dish.id));
      if (!product) return;
      try {
        setDetail(toDetailItem(product));
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : "That dish is unavailable");
      }
    },
    [byId],
  );

  const closeDetail = useCallback(() => setDetail(null), []);

  const goToMenu = useCallback(() => {
    const target = document.getElementById("menu");
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  const detailAction = useMemo<DetailAction>(
    () => ({
      label: "Add to order",
      onActivate: (item) => {
        setOrdered((n) => n + 1);
        toast.success(`Added ${item.title} to your order`);
      },
    }),
    [],
  );

  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

  return {
    name: RESTAURANT_NAME,
    status,
    error,
    reload: load,
    dishes,
    detail,
    inspect,
    closeDetail,
    detailAction,
    ordered,
    goToMenu,
    links: LINKS,
    menuOpen,
    toggleMenu,
  };
}

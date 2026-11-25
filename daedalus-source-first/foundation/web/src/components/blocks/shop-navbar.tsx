// Shared navbar for the shop pages. The cart count comes from the frozen cart primitive.
import { Link, NavLink } from "react-router-dom";
import { useCart } from "@/lib/cart";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm ${isActive ? "font-semibold text-foreground" : "text-muted-foreground"}`;

export function ShopNavbar({ brand, basePath = "" }: { brand: string; basePath?: string }) {
  const { count } = useCart();
  const at = (path: string) => `${basePath}${path}`;
  return (
    <header data-shop-navbar="true" className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3">
        <Link to={at("/")} className="text-sm font-semibold uppercase tracking-wide">{brand}</Link>
        <nav aria-label="Shop" className="flex items-center gap-5">
          <NavLink to={at("/")} end className={linkClass}>Home</NavLink>
          <NavLink to={at("/shop")} className={linkClass}>Shop</NavLink>
          <NavLink to={at("/about")} className={linkClass}>About</NavLink>
          <NavLink to={at("/contact")} className={linkClass}>Contact</NavLink>
          <NavLink to={at("/admin")} className={linkClass}>Admin</NavLink>

          <NavLink to={at("/cart")} className={linkClass}>Cart</NavLink>
          <span data-cart-count="true" aria-label={`${count} items in cart`}
                className="inline-flex min-w-6 items-center justify-center rounded-full border border-border px-2 py-0.5 text-xs font-medium">
            {count}
          </span>
        </nav>
      </div>
    </header>
  );
}

import { Link as _Link } from "react-router-dom";
export const BrandLink = _Link;

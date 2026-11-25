import { Outlet } from "react-router-dom";
import { ShopNavbar } from "@/components/blocks/shop-navbar";
import { Link } from "react-router-dom";
import { ShopFooter } from "@/components/blocks/shop-footer";

export function ShopLayout({ brand = "XYZ" }: { brand?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ShopNavbar brand={brand} basePath="/store" />
      <nav className="mx-auto flex w-full max-w-6xl gap-4 px-6 pt-2 text-sm text-muted-foreground">
        <Link to="/store/shop">Shop</Link>
        <Link to="/store/about">About</Link>
        <Link to="/store/contact">Contact</Link>
        <Link to="/store/admin">Admin</Link>
      </nav>
      <main className="flex-1"><Outlet /></main>
      <ShopFooter brand={brand} />
    </div>
  );
}

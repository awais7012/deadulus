import { Outlet } from "react-router-dom";
import { ShopNavbar } from "@/components/blocks/shop-navbar";
import { Link } from "react-router-dom";
import { ShopFooter } from "@/components/blocks/shop-footer";

export function ShopLayout({ brand = "XYZ" }: { brand?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ShopNavbar brand={brand} basePath="/store" />
            <main className="flex-1"><Outlet /></main>
      <ShopFooter brand={brand} />
    </div>
  );
}

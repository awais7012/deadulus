import { NavLink, Route, Routes } from "react-router-dom";
import { ShopRoutes } from "@/pages/shop/ShopRoutes";
import Generated from "@/components/generated/Generated";
import RestaurantGenerated from "@/components/generated/RestaurantGenerated";
import ShopGenerated from "@/components/generated/ShopGenerated";
import GlassyDashboard from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { SessionProvider, useSession } from "@/lib/session";
import { useSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Admin } from "@/pages/Admin";
import { AnalyticsPage } from "@/pages/Analytics";
import { GeneratedDashboard } from "@/pages/GeneratedDashboard";
import { SneakerPage } from "@/pages/Sneaker";
import { GeneratedProductPage } from "@/pages/GeneratedProduct";
import { Browse } from "@/pages/Browse";
import { Fixture } from "@/pages/Fixture";
import { Detail } from "@/pages/Detail";
import { Lab } from "@/pages/Lab";
import { Login } from "@/pages/Login";

function navClass({ isActive }: { isActive: boolean }): string {
  return cn(
    "text-sm font-medium transition-colors hover:text-foreground",
    isActive ? "text-foreground" : "text-muted-foreground",
  );
}

function SiteHeader() {
  const { site } = useSite();
  const { user, refresh } = useSession();
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4">
        <NavLink to="/" className="flex items-center gap-2">
          <span className="font-semibold tracking-tight">{site?.name ?? "Foundry"}</span>
          <Badge variant="secondary" className="hidden sm:inline-flex">
            reference
          </Badge>
        </NavLink>
        <nav className="flex flex-wrap items-center gap-3 sm:gap-4">
          <NavLink to="/" className={navClass} end>
            Records
          </NavLink>
          <NavLink to="/generated" className={navClass}>
            Site
          </NavLink>
          <NavLink to="/restaurant" className={navClass}>
            Restaurant
          </NavLink>
          <NavLink to="/lab" className={navClass}>
            Lab
          </NavLink>
          <NavLink to="/admin" className={navClass}>
            Admin
          </NavLink>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-muted-foreground sm:inline">
                Signed in as {user.email}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await api.logout();
                  await refresh();
                }}
              >
                Sign out
              </Button>
            </div>
          ) : (
            <NavLink to="/login" className={navClass}>
              Sign in
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}

// The application shell for every route except the restaurant site, which renders full-bleed.
function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Routes>
          <Route path="/" element={<Browse />} />
          <Route path="/records/:id" element={<Detail />} />
          <Route path="/generated" element={<Generated />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<p className="text-muted-foreground">Page not found.</p>} />
                  <Route path="/store/*" element={<ShopRoutes />} />
        </Routes>
      </main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        Daedalus source-first reference · React + Express + MySQL
      </footer>
    </div>
  );
}

export function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/restaurant" element={<RestaurantGenerated />} />
        <Route path="/shop" element={<ShopGenerated />} />
        <Route path="/glassy" element={<GlassyDashboard />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/generated-dashboard" element={<GeneratedDashboard />} />
        <Route path="/sneaker" element={<SneakerPage />} />
        <Route path="/generated-product" element={<GeneratedProductPage />} />
        <Route path="/fixture" element={<Fixture />} />
        <Route path="*" element={<AppShell />} />
      </Routes>
    </SessionProvider>
  );
}

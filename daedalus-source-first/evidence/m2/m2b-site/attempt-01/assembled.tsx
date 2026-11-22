import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useRestaurantSite, RestaurantSite, SiteLink } from "@/lib/restaurant";
import { SushiConveyorMenu, ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { ProductDetail, DetailItem } from "@/components/blocks/product-detail/product-detail";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

export default function Generated() {
  const site = useRestaurantSite();
  const ctaElement = <MagneticButton className="bg-background text-foreground ring-1 ring-border shadow-xl" onClick={site.goToMenu}>Explore the menu</MagneticButton>;
  const menuElement = (
    <div className="mx-auto w-full max-w-6xl">
      {site.status === "loading" && <Skeleton className="h-64 w-full" />}
      {site.status === "error" && (
        <Alert variant="destructive">
          <AlertTitle>We could not load the menu</AlertTitle>
          <AlertDescription>{site.error}</AlertDescription>
          <Button className="mt-3" onClick={site.reload}>Retry</Button>
        </Alert>
      )}
      {site.status === "ready" && site.dishes.length === 0 && <p className="py-10 text-center text-muted-foreground">Our menu is being prepared.</p>}
      {site.status === "ready" && site.dishes.length > 0 && (
        <SushiConveyorMenu items={site.dishes} onAdd={site.inspect} autoplay />
      )}
    </div>
  );
  const detailElement = <ProductDetail item={site.detail} onDismiss={site.closeDetail} action={site.detailAction} />;
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <header data-slot="nav">
<div className="container-shell">
  <div className="flex justify-between items-center py-4">
    <div className="text-foreground">
      {site.name}
    </div>
    <div className="hidden md:flex items-center gap-6">
      {site.links.map(l => (
        <Link key={l.href} to={l.href} className="text-muted-foreground hover:text-foreground">
          {l.label}
        </Link>
      ))}
    </div>
    <button className="md:hidden text-muted-foreground hover:text-foreground" onClick={site.toggleMenu}>
      Menu
    </button>
  </div>
  {site.menuOpen && (
    <div className="md:hidden bg-background p-4">
      {site.links.map(l => (
        <Link key={l.href} to={l.href} className="block text-muted-foreground hover:text-foreground py-2">
          {l.label}
        </Link>
      ))}
    </div>
  )}
</div>
      </header>
      <section data-slot="hero">
<div className="container-shell relative bg-primary text-primary-foreground py-16">
  <img className="absolute inset-0 h-full w-full object-cover" src="/media/hero-dining.svg" alt=""/>
  <div className="absolute inset-0 bg-primary/70"/>
  <div className="relative z-10 text-center">
    <h1 className="text-4xl font-bold">Welcome to {site.name}</h1>
    <p className="text-lg text-muted-foreground">Experience the best dining in town.</p>
    {ctaElement}
  </div>
</div>
      </section>
      <section id="menu" data-slot="menu">
<div className="container-shell py-16">
  <h2 className="text-2xl font-bold mb-8">Our Menu</h2>
  {menuElement}
</div>
      </section>
      <section id="story" data-slot="story">
<div className="container-shell py-16">
  <h2 className="text-2xl font-bold mb-8">Our Story</h2>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
    {site.links.map(l => (
      <Card key={l.href} className="bg-background shadow-md">
        <CardHeader className="bg-card">
          <CardTitle>{l.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription>{l.label} is a key part of our story.</CardDescription>
        </CardContent>
      </Card>
    ))}
  </div>
</div>
      </section>
      <footer id="visit" data-slot="footer">
<footer className="container-shell bg-background py-8 text-center">
  <div className="text-muted-foreground">
    © {new Date().getFullYear()} {site.name}. All rights reserved.
  </div>
</footer>
      </footer>
      {detailElement}
    </div>
  );
}

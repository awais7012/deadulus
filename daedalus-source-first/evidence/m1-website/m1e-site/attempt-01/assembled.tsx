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
  const ctaElement = <MagneticButton onClick={site.goToMenu}>Explore the menu</MagneticButton>;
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
<header className="bg-background text-foreground p-4">
  <div className="container flex justify-between items-center">
    <h1 className="text-primary-foreground text-2xl font-bold">{site.name}</h1>
    <button onClick={site.toggleMenu} className="md:hidden">
      {site.menuOpen ? 'Close Menu' : 'Open Menu'}
    </button>
    {site.menuOpen && (
      <div className="md:hidden flex gap-4">
        {site.links.map(link => (
          <Link key={link.href} to={link.href} className="text-primary-foreground hover:text-primary">
            {link.label}
          </Link>
        ))}
      </div>
    )}
  </div>
</header>
      </header>
      <section data-slot="hero">
<section className="bg-primary text-primary-foreground text-center py-16">
  <div className="container">
    <h1 className="text-6xl font-bold mb-4">Welcome to {site.name}</h1>
    <p className="text-xl mb-8">Experience the best cuisine in town.</p>
    {ctaElement}
  </div>
</section>
      </section>
      <section id="menu" data-slot="menu">
<section className="bg-background text-foreground py-16">
  <div className="container">
    <h2 className="text-4xl font-bold mb-8">Our Menu</h2>
    {menuElement}
  </div>
</section>
      </section>
      <section id="story" data-slot="story">
<section className="bg-background text-foreground py-16">
  <div className="container">
    <h2 className="text-4xl font-bold mb-8">Our Story</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      <Card>
        <CardHeader>
          <CardTitle>Our Mission</CardTitle>
        </CardHeader>
        <CardContent>
          <p>To serve the freshest, most delicious food in a welcoming atmosphere.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our History</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Opened in 2010, we've been serving our community with love and care.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our Team</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Our chefs and staff are passionate about what they do and make every meal a special experience.</p>
        </CardContent>
      </Card>
    </div>
  </div>
</section>
      </section>
      <footer id="visit" data-slot="footer">
<footer className="bg-background text-foreground py-4">
  <div className="container flex justify-between items-center">
    <p className="text-muted-foreground">© {new Date().getFullYear()} {site.name}</p>
    <ul className="flex gap-4">
      {site.links.map(link => (
        <li key={link.href}>
          <Link to={link.href} className="text-muted-foreground hover:text-primary">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  </div>
</footer>
      </footer>
      {detailElement}
    </div>
  );
}

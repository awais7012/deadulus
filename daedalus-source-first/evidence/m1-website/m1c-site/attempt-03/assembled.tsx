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
<div className="bg-white shadow-md">
  <nav className="container mx-auto px-4 py-3 flex justify-between items-center">
    <div className="flex items-center">
      <Link to="/" className="text-2xl font-bold">{site.name}</Link>
    </div>
    <div className="md:flex space-x-4 hidden" style={{ display: site.menuOpen ? 'flex' : 'none' }}>
      {site.links.map(link => (
        <Link key={link.href} to={link.href} className="text-gray-600 hover:text-gray-800">{link.label}</Link>
      ))}
    </div>
    <button onClick={site.toggleMenu} className="md:hidden text-gray-600 hover:text-gray-800">
      {site.menuOpen ? 'Close Menu' : 'Open Menu'}
    </button>
  </nav>
</div>
      </header>
      <section data-slot="hero">
<div className="bg-cover bg-center h-screen flex flex-col justify-center items-center text-white">
  <h1 className="text-5xl font-bold mb-4">Welcome to {site.name}</h1>
  <p className="text-xl mb-8">Experience the best food in town.</p>
  {ctaElement}
</div>
      </section>
      <section id="menu" data-slot="menu">
<div className="bg-white py-8">
  <div className="container mx-auto px-4">
    <h2 className="text-3xl font-bold mb-6">Our Menu</h2>
    {menuElement}
  </div>
</div>
      </section>
      <section id="story" data-slot="story">
<div className="bg-gray-100 py-8">
  <div className="container mx-auto px-4">
    <h2 className="text-3xl font-bold mb-6">Our Story</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Our Mission</CardTitle>
        </CardHeader>
        <CardContent>
          <p>We strive to provide the freshest, most delicious food in town.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our Team</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Our team is passionate about cooking and serving delicious food.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our Location</CardTitle>
        </CardHeader>
        <CardContent>
          <p>123 Main St, Town, Country</p>
        </CardContent>
      </Card>
    </div>
  </div>
</div>
      </section>
      <footer id="visit" data-slot="footer">
<div className="bg-gray-800 text-white py-4">
  <div className="container mx-auto px-4 flex justify-between items-center">
    <div>
      <p>{site.name}</p>
      <p>{site.links.map(link => <a key={link.href} href={link.href} className="text-gray-400 hover:text-white">{link.label}</a>)}</p>
    </div>
    <p>&copy; {new Date().getFullYear()} {site.name}. All rights reserved.</p>
  </div>
</div>
      </footer>
      {detailElement}
    </div>
  );
}

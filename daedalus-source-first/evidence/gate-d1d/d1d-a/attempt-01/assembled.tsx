import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, BadgeProps, badgeVariants } from "@/components/ui/badge";
import { Button, ButtonProps, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { Link } from "react-router-dom";
import { toast } from "sonner";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <section data-slot="hero" aria-label="Hero">
<div className="hero min-h-screen bg-base-200">
  <div className="hero-content text-center">
    <h1 className="text-5xl font-bold">Welcome to Our Restaurant</h1>
    <p className="py-6">Experience the best food in town with our delicious menu.</p>
    <Button variant="primary" size="lg" onClick={() => toast('Order now!')}>
      Order Now
    </Button>
  </div>
</div>
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
{catalogue.status === 'loading' && (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: 12 }).map((_, i) => (
      <Skeleton key={i} className="rounded-lg" />
    ))}
  </div>
)}
{catalogue.status === 'error' && (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{catalogue.error.message}</AlertDescription>
  </Alert>
)}
{catalogue.status === 'success' && catalogue.items.length === 0 && (
  <Alert variant="default">
    <AlertTitle>No products found</AlertTitle>
    <AlertDescription>There are no products available at the moment.</AlertDescription>
  </Alert>
)}
{catalogue.status === 'success' && catalogue.items.length > 0 && (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {catalogue.items.map((product) => (
      <Card key={product.id} className="bg-base-100 shadow-xl">
        <CardHeader>
          <CardTitle>{product.name}</CardTitle>
          <CardDescription>{product.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <img src={product.imageUrl} alt={product.name} className="w-full h-48 object-cover" />
          <div className="flex justify-between items-center">
            <p className="text-lg font-semibold">
              {product.currency} {product.price}
            </p>
            <Button variant="secondary" size="sm" onClick={() => toast('Added to cart!')}>
              Add to Cart
            </Button>
          </div>
        </CardContent>
      </Card>
    ))}
  </div>
)}
      </section>
    </main>
  );
}

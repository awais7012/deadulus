import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, BadgeProps, badgeVariants } from "@/components/ui/badge";
import { Button, ButtonProps, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { MagneticButton } from "@/components/blocks/magnetic-button";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <section data-slot="hero" aria-label="Hero">
<h1>Welcome to Our Restaurant</h1>
<p>Discover the best food in town with our delicious menu.</p>
<MagneticButton onClick={() => toast("Order now!")}>Order Now</MagneticButton>
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
{catalogue.status === "loading" && <Skeleton className="w-full h-48" />}
{catalogue.status === "error" && <Alert variant="destructive"><AlertTitle>Error</AlertTitle><AlertDescription>{catalogue.error}</AlertDescription></Alert>}
{catalogue.status === "ready" && (
  <div>
    {catalogue.items.length > 0 ? (
      <div>
        {catalogue.items.map(item => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle>{item.name}</CardTitle>
              {item.category && <Badge variant="secondary">{item.category}</Badge>}
            </CardHeader>
            <CardContent>
              {item.description && <CardDescription>{item.description}</CardDescription>}
              {item.imageUrl && <img src={item.imageUrl} alt={item.name} />}
              <CardFooter>
                <span>{item.currency || "$"}{item.price}</span>
                <Button onClick={() => toast(`Added ${item.name} to cart!`)}>Add to Cart</Button>
              </CardFooter>
            </CardContent>
          </Card>
        ))}
      </div>
    ) : (
      <p>{catalogue.emptyLabel || "No products available."}</p>
    )}
  </div>
)}
      </section>
    </main>
  );
}

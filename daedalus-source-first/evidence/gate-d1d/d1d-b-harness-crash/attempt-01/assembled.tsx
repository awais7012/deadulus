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
<div className="hero">
  <h1>Welcome to Our Restaurant</h1>
  <p>Experience the best food in town with our delicious menu.</p>
  <MagneticButton onClick={() => toast('Order now!')} disabled={false} className="cta-button" strength="medium" maxDistance="100px">
    Order Now
  </MagneticButton>
</div>
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
<ProductCatalogue 
  items={catalogue.items} 
  status={catalogue.status} 
  error={catalogue.error} 
  onAdd={(product) => toast(`Added ${product.name} to cart!`)} 
  onSelect={(product) => toast(`Selected ${product.name}`)} 
  onRetry={catalogue.reload} 
  emptyLabel="No products available."
/>
      </section>
    </main>
  );
}

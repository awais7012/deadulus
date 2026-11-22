import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { toast } from "sonner";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
{catalogue.status === "loading" ? (
  <Skeleton className="h-40 w-full" />
) : catalogue.status === "error" ? (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{catalogue.error}</AlertDescription>
  </Alert>
) : (
  <ProductCatalogue
    items={catalogue.items}
    status={catalogue.status}
    error={catalogue.error}
    onAdd={(product) => toast(`Added ${product.name} to cart`)}
    onSelect={(product) => toast(`Selected ${product.name}`)}
    onRetry={catalogue.reload}
    emptyLabel="No products available"
  />
)}
    </main>
  );
}

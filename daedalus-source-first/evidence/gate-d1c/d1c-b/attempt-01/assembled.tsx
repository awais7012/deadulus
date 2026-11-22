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
{catalogue.status === "loading" ? (
  <div className="flex justify-center items-center h-full">
    <Skeleton className="w-1/2 h-1/2" />
  </div>
) : catalogue.status === "error" ? (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{catalogue.error}</AlertDescription>
  </Alert>
) : (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {catalogue.items.map((product) => (
      <Card key={product.id}>
        <CardHeader>
          <CardTitle>{product.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <img
            src={product.imageUrl || "placeholder.jpg"}
            alt={product.name}
            className="w-full h-auto"
          />
          <CardDescription>{product.description}</CardDescription>
          <div className="flex justify-between items-center">
            <div>
              {product.currency} {product.price}
            </div>
            <Button
              variant="default"
              onClick={() => toast(`Added ${product.name} to cart`)}
            >
              Add to Cart
            </Button>
          </div>
        </CardContent>
      </Card>
    ))}
  </div>
)}
    </main>
  );
}

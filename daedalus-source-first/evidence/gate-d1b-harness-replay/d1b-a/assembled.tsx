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
{catalogue.status === "loading" ? (
  <Skeleton className="h-40 w-full" />
) : catalogue.status === "error" ? (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{catalogue.error}</AlertDescription>
  </Alert>
) : (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {catalogue.items.map((product) => (
      <Card key={product.id} className="shadow-md">
        <CardHeader className="flex flex-col items-center">
          <CardTitle>{product.name}</CardTitle>
          <CardDescription>{product.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <img
            src={product.imageUrl || "/placeholder.jpg"}
            alt={product.name}
            className="w-full h-40 object-cover"
          />
          <div className="flex justify-between items-center mt-4">
            <div className="text-xl font-bold">
              {product.currency} {product.price}
            </div>
            <Button variant="default" onClick={() => toast("Added to cart")}>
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

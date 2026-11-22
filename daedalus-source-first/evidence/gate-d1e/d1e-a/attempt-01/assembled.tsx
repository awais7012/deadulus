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
<div>
  <h1>Welcome to Our Restaurant</h1>
  <p>Enjoy the best food in town.</p>
  <Button variant="default" onClick={() => catalogue.reload()}>
    Reload Catalogue
  </Button>
</div>
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
{catalogue.status === "loading" && <Skeleton className="h-40" />}
{catalogue.status === "error" && (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{catalogue.error}</AlertDescription>
  </Alert>
)}
{catalogue.status === "ready" && (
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
            <span>{item.currency ? item.currency : '$'}{item.price}</span>
          </CardFooter>
        </CardContent>
      </Card>
    ))}
  </div>
)}
      </section>
    </main>
  );
}

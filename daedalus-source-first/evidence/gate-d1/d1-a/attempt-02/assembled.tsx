import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { toast } from "sonner";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      {/* QWEN_BODY_START */}
<QWEN_BODY>
  <header>
    <nav>
      <ul>
        <li><Link to="/">Home</Link></li>
        <li><Link to="/menu">Menu</Link></li>
        <li><Link to="/about">About</Link></li>
        <li><Link to="/contact">Contact</Link></li>
      </ul>
    </nav>
  </header>
  <main>
    <section>
      <h1>Our Menu</h1>
      {catalogue.status === "loading" && (
        <Skeleton variant="rectangular" width="100%" height={200} />
      )}
      {catalogue.status === "error" && (
        <Alert severity="error">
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
                <CardSubtitle>{item.category}</CardSubtitle>
              </CardHeader>
              <CardContent>
                <img src={item.imageUrl || "/default-image.jpg"} alt={item.name} />
                <p>{item.description}</p>
                <p>{item.currency}{item.price}</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => toast(`Added ${item.name} to cart`)}>
                  Add to Cart
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </section>
    <section>
      <h2>Call to Action</h2>
      <Button variant="contained" color="primary" onClick={() => toast("Thank you for visiting!")}>
        Visit Us Today!
      </Button>
    </section>
  </main>
  <footer>
    <p>&copy; 2023 Restaurant Name. All rights reserved.</p>
  </footer>
</QWEN_BODY>
      {/* QWEN_BODY_END */}
    </main>
  );
}

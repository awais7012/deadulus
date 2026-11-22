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
      <h1>Welcome to Our Restaurant</h1>
      <MagneticButton onClick={() => toast("Order now!")}>Order Now</MagneticButton>
    </section>
    <section>
      <h2>Product Menu</h2>
      {catalogue.status === "loading" && <Skeleton count={4} />}
      {catalogue.status === "error" && (
        <Alert severity="error">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{catalogue.error}</AlertDescription>
          <Button onClick={catalogue.reload}>Retry</Button>
        </Alert>
      )}
      {catalogue.status === "ready" && (
        <ProductCatalogue
          items={catalogue.items}
          status={catalogue.status}
          error={catalogue.error}
          onAdd={(product) => toast(`${product.name} added to cart!`)}
          onRetry={catalogue.reload}
        />
      )}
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

import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { ProductDetail } from "@/components/blocks/product-detail/product-detail";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { useShopSite } from "@/lib/shop";

export default function Generated() {
  const shop = useShopSite();
  const ctaElement = <MagneticButton onClick={shop.goToCatalogue}>Browse the collection</MagneticButton>;
  const catalogueElement = (
    <ProductCatalogue
      items={shop.items}
      status={shop.status}
      error={shop.error}
      onRetry={shop.reload}
      onAdd={shop.add}
      onSelect={shop.select}
      emptyLabel="The kiln is still warm — new work is coming."
    />
  );
  const detailElement = (
    <ProductDetail item={shop.detail} onDismiss={shop.closeDetail} action={{ label: "Add to basket", onActivate: shop.addDetail }} />
  );
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <header data-slot="nav">
      <div className="container-shell py-4"><span className="font-semibold">Shop</span></div>
      </header>
      <section data-slot="hero" className="bg-primary text-primary-foreground">
      <div className="container-shell py-24"><h1 className="text-4xl font-semibold">Shop</h1>{ctaElement}</div>
      </section>
      <section id="catalogue" data-slot="catalogue">
      <div className="container-shell pt-16"><h2 className="text-3xl font-semibold">Collection</h2></div>
        <div className="container-shell pb-16">{catalogueElement}</div>
      </section>
      <section id="story" data-slot="story">
      <div className="container-shell py-16"><h2 className="text-2xl font-semibold">The studio</h2></div>
      </section>
      <footer data-slot="footer">
      <div className="container-shell py-6"><p className="text-sm text-muted-foreground">Kiln &amp; Co.</p></div>
      </footer>
      {detailElement}
    </div>
  );
}

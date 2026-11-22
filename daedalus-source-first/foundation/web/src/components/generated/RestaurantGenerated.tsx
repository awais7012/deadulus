import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useRestaurantSite, RestaurantSite, SiteLink } from "@/lib/restaurant";
import { SushiConveyorMenu, ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { ProductDetail, DetailItem } from "@/components/blocks/product-detail/product-detail";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

export default function Generated() {
  const site = useRestaurantSite();
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <div className="container-shell py-24 text-center">
        <h1 className="text-3xl font-semibold">Restaurant page placeholder</h1>
        <p className="mt-3 text-muted-foreground">Controller-owned placeholder (not model output). No M2 arm met the visual bar; see docs/M2-REPORT.md.</p>
        <div className="mt-8 flex justify-center"><MagneticButton onClick={site.goToMenu}>Explore the menu</MagneticButton></div>
      </div>
    </div>
  );
}

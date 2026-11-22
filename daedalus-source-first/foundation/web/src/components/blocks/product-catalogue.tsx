import { useState } from "react";
import { motion } from "framer-motion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface CatalogueItem {
  id: string | number;
  name: string;
  description?: string;
  category?: string;
  price: number;
  currency?: string;
  imageUrl?: string | null;
}

export interface ProductCatalogueProps {
  items: CatalogueItem[];
  status: "loading" | "ready" | "error";
  error?: string | null;
  onAdd?: (item: CatalogueItem) => void;
  onSelect?: (item: CatalogueItem) => void;
  onRetry?: () => void;
  emptyLabel?: string;
}

function formatPrice(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

/** Presentational catalogue card. Adapted from supplied components; frozen Card/Badge/Button reused. */
export function ProductCard({
  item,
  onAdd,
  onSelect,
}: {
  item: CatalogueItem;
  onAdd?: (item: CatalogueItem) => void;
  onSelect?: (item: CatalogueItem) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = item.imageUrl && !imageFailed;

  return (
    <motion.div
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="h-full"
    >
      <Card className="flex h-full flex-col overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect?.(item)}
          aria-label={`View ${item.name}`}
          className="block w-full"
        >
          {showImage ? (
            <img
              src={item.imageUrl ?? ""}
              alt={item.name}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="aspect-square w-full object-cover"
            />
          ) : (
            <div
              aria-hidden
              className="grid aspect-square w-full place-items-center bg-gradient-to-br from-muted to-secondary text-2xl font-semibold text-muted-foreground"
            >
              {item.name.slice(0, 1)}
            </div>
          )}
        </button>
        <CardContent className="flex flex-1 flex-col gap-2 pt-4">
          {item.category && (
            <Badge variant="outline" className="w-fit">
              {item.category}
            </Badge>
          )}
          <h3 className="text-base font-semibold leading-tight">{item.name}</h3>
          {item.description && (
            <p className="text-sm text-muted-foreground">{item.description}</p>
          )}
        </CardContent>
        <CardFooter className="mt-auto flex items-center justify-between gap-2 pt-0">
          <span className="text-lg font-semibold tabular-nums">
            {formatPrice(item.price, item.currency ?? "USD")}
          </span>
          <Button size="sm" onClick={() => onAdd?.(item)}>
            Add
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  );
}

export function ProductCatalogue({
  items,
  status,
  error,
  onAdd,
  onSelect,
  onRetry,
  emptyLabel = "No products are available yet.",
}: ProductCatalogueProps) {
  if (status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load the catalogue</AlertTitle>
        <AlertDescription className="flex items-center gap-3">
          <span>{error ?? "The catalogue request failed."}</span>
          {onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry}>
              Retry
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  if (status === "loading") {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-72 w-full" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="grid place-items-center rounded-lg border border-dashed py-16 text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <li key={item.id}>
          <ProductCard item={item} onAdd={onAdd} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
}

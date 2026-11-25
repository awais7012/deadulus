// Shared footer. The demo notice is controller copy, not a model claim.
export function ShopFooter({ brand }: { brand: string }) {
  return (
    <footer data-shop-footer="true" className="mt-16 border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{brand}</p>
        <p data-demo-notice="true">
          Demo storefront — front-end only. The cart is stored in this browser; no payment is processed and no
          order is placed.
        </p>
      </div>
    </footer>
  );
}

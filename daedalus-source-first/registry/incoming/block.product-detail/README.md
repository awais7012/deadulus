# Product detail dialog

Selecting an item opens a centered detail panel above a dimmed catalogue. The badge, photo, description and optional action follow the data. The price stays visible when an image is missing. Use it for a restaurant menu item, cosmetic or merchandise quick view. A dense comparison table and a checkout workflow need independent components.

Import `ProductDetail` and `DetailItem` from `@/components/blocks/product-detail/product-detail`. Required props are `item: DetailItem | null` and `onDismiss: () => void`. A null item closes the panel. The optional `action?: { label: string; onActivate: (item: DetailItem) => void }` runs the caller's handler. The item requires `id: string | number`, `title: string` and `priceLabel: string`. The fields `image`, `description` and `category` are optional strings. See the typechecked `example.tsx`.

The frozen Radix-backed Dialog supplies the portal, keyboard focus handling, accessible title and description. Escape, the close icon and Done dismiss it. Focus returns to the opener when available. Width follows the viewport and long content scrolls within a height limit. The content disables its entrance animation for reduced motion. Keep the title, description, close affordance and focus restoration when customizing content. The caller may change the currency locale, item data and action. No app-level provider is required. The dependencies, exports and theme tokens are enumerated in the release manifest and compiler contract.

The live catalogue composes the dialog on `/lab`. See `integration.md` for data behavior and the intake browser report for tested states.

# Catalogue quick view

1. A selected catalogue item supplies the identity, display name, numeric price and optional image, description, category and currency.
2. The shared `Product` type lives in `@/lib/contracts/products`. `toDetailItem(product, locale?)` returns `DetailItem` as defined in the compiler contract.
3. `api.products()` calls public `GET /api/products`. No request body is accepted by the frontend.
4. Express maps SQL rows into response objects. The typed API client calls `parseProducts` on the received JSON. This route currently has no server-side response Zod schema.
5. The products domain owns the `products` table.
6. The existing catalogue route queries the connection pool directly, reads rows ordered by id and converts integer cents to currency units. There are no request-derived query parameters.
7. `useProductCatalogue` calls the typed client. The parent converts the clicked row with `toDetailItem`, using Intl and the declared currency. The dialog renders the resulting props.
8. While loading, the existing catalogue shows a busy skeleton.
9. An empty list displays the catalogue's empty message. No modal opens.
10. A failed list request shows the API error. A failed modal image is hidden. The remaining details and dismissal controls stay usable.
11. Retry calls the hook's reload function. No demo rows replace a failed request.
12. Selecting an item opens it. Escape and Done clear the selection. The optional action receives that item.
13. The reference quick view performs reads only. A purchasing action requires a separately implemented cart feature.
14. Public catalogue reads require no session. Connecting private inventory requires its own authenticated endpoint and server-side access checks.
15. Exercise selection, focus return, price, images, retry, empty and responsive layout using `scripts/verify_intake.py`. For live evidence, compare the selected product and price with its MySQL row.

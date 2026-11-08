---
name: site-ecommerce
version: v1
tokens_estimate: 319
---

Site type: e-commerce storefront (single page, in-memory cart).
Sections, in order: sticky header (store name, search or filter control, cart button with a count badge); hero band (headline, one line, accent); filter chips or category select; product grid (at least 8 products); cart drawer; footer.
Product data in src/data.js: id, name, category, price (a number), one detail line, and a visual (an emoji or a gradient pair). Never use external image URLs.
Product card: visual on top, name, detail line, price, "Add to cart" button.
Cart drawer: slides in from the right over a dim overlay; each line shows name, unit price, quantity with - and + buttons, line total, and a remove button; subtotal at the bottom; a "Checkout" button; a friendly empty state. The cart count in the header is the sum of quantities.
Checkout must work: the button opens a short summary with a name and email form (validated) and a "Place order" button that shows a thank-you message and empties the cart.
Rules: adding the same product again raises its quantity; quantity never goes below 1 (use remove for that); money is shown with two decimals; if the request asks for filters, sizes, stock limits or a wishlist, build exactly those and make them affect what is shown or what can be added.

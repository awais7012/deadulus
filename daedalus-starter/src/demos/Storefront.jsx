// Daedalus 2.0 — demo: e-commerce storefront.
//
// Exercises: ProductGrid, ProductCard, SearchInput, Select, QuantitySelector, CartItem, PriceDisplay,
// CartPanel-style drawer via Modal, Badge, EmptyState, Toast, formatPrice, useCart, matchesQuery.
// Demonstrates the CRUD/state rules from the knowledge base: derived state (never duplicated),
// a controlled search box, and an empty state for a filtered-to-nothing catalogue.

import React from 'react'
import { Container, Section, Row, Stack, Grid, PageHeader } from '@/components/ui/layout.jsx'
import { Badge, Card, StatCard } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { SearchInput, Select } from '@/components/ui/forms.jsx'
import { Alert, EmptyState, Modal } from '@/components/ui/feedback.jsx'
import { CartItem, PriceDisplay, ProductGrid, formatPrice } from '@/components/ui/commerce.jsx'
import { StoreLayout } from '@/components/shared/layouts.jsx'
import { useCart, useToast } from '@/components/shared/hooks.jsx'
import { clamp, matchesQuery } from '@/components/shared/lib.js'
import { products } from '@/data/sample.js'

const CATEGORIES = ['All', 'Coffee', 'Equipment', 'Lifestyle']

export default function Storefront() {
  const cart = useCart()
  const toast = useToast()
  const [query, setQuery] = React.useState('')
  const [category, setCategory] = React.useState('All')
  const [cartOpen, setCartOpen] = React.useState(false)

  // Derived, never stored: filtering is a pure function of the two inputs above.
  const visible = React.useMemo(
    () =>
      products
        .filter((p) => category === 'All' || p.category === category)
        .filter((p) => matchesQuery(p, query, ['name', 'category'])),
    [query, category],
  )

  const shipping = cart.subtotal > 50 || cart.subtotal === 0 ? 0 : 4.5
  const total = cart.subtotal + shipping

  return (
    <StoreLayout
      brand="Northwind Roasters"
      links={[
        { label: 'Shop', href: '#demos/storefront', active: true },
        { label: 'Coffee', href: '#demos/storefront' },
        { label: 'Equipment', href: '#demos/storefront' },
        { label: 'About', href: '#demos/storefront' },
      ]}
      cartCount={cart.count}
      onCartClick={() => setCartOpen(true)}
      footer={
        <Row between gap={4}>
          <span>© 2026 Northwind Roasters — demo content</span>
          <span className="dd-muted">Built with the Daedalus starter</span>
        </Row>
      }
    >
      <Container>
        <Section size="tight">
          <PageHeader
            title="Freshly roasted, honestly priced"
            description="Small-batch coffee and the equipment to brew it. Free delivery over $50."
            actions={<Badge variant="success" icon="check-circle">In stock daily</Badge>}
          />

          <Grid min={14} gap={6} style={{ marginBottom: 'var(--space-8)' }}>
            <StatCard label="Products" value={products.length} icon="package" hint="in the catalogue" />
            <StatCard label="In your cart" value={cart.count} icon="cart" hint={cart.count ? 'ready to check out' : 'still empty'} />
            <StatCard label="Subtotal" value={formatPrice(cart.subtotal)} icon="chart" hint={shipping === 0 ? 'free shipping' : `+ ${formatPrice(shipping)} shipping`} />
          </Grid>

          <Card variant="default">
            <Row gap={4} between>
              <div style={{ flex: '1 1 18rem', minWidth: '14rem' }}>
                <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search coffee or equipment…" />
              </div>
              <div style={{ flex: '0 1 14rem', minWidth: '12rem' }}>
                <Select
                  label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <Button variant="ghost" icon="filter" onClick={() => { setQuery(''); setCategory('All') }}>
                Reset
              </Button>
            </Row>
          </Card>

          <div style={{ marginTop: 'var(--space-6)' }}>
            {visible.length === 0 ? (
              <EmptyState
                icon="search"
                title="No products match those filters"
                description={`Nothing matched “${query}” in ${category === 'All' ? 'any category' : category}.`}
                action={<Button variant="secondary" onClick={() => { setQuery(''); setCategory('All') }}>Clear filters</Button>}
              />
            ) : (
              <ProductGrid
                products={visible}
                onAdd={(p) => { cart.add(p, 1); toast.success('Added to cart', `${p.name} is in your cart.`) }}
              />
            )}
          </div>
        </Section>
      </Container>

      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={`Your cart (${cart.count})`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCartOpen(false)}>Keep shopping</Button>
            <Button
              variant="primary"
              disabled={cart.isEmpty}
              onClick={() => {
                toast.success('Order placed', `${cart.count} item(s), ${formatPrice(total)}.`)
                cart.clear()
                setCartOpen(false)
              }}
            >
              Checkout {formatPrice(total)}
            </Button>
          </>
        }
      >
        {cart.isEmpty ? (
          <EmptyState
            icon="cart"
            title="Your cart is empty"
            description="Add a product and it will appear here with a quantity selector."
            action={<Button variant="secondary" onClick={() => setCartOpen(false)}>Browse products</Button>}
          />
        ) : (
          <Stack gap={4}>
            <Alert variant="info" title="Free delivery over $50">
              {shipping === 0 ? 'This order ships free.' : `Add ${formatPrice(50 - cart.subtotal)} more for free shipping.`}
            </Alert>
            <div>
              {cart.items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  onQuantity={(it, qty) => cart.setQuantity(it.id, clamp(qty, 1, 99))}
                  onRemove={(it) => { cart.remove(it.id); toast.info('Removed', `${it.name} left your cart.`) }}
                />
              ))}
            </div>
            <Row between>
              <span className="dd-muted">Subtotal</span>
              <PriceDisplay value={cart.subtotal} />
            </Row>
            <Row between>
              <span className="dd-muted">Shipping</span>
              <span className="dd-price">{shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
            </Row>
            <Row between>
              <strong>Total</strong>
              <PriceDisplay value={total} size="lg" />
            </Row>
          </Stack>
        )}
      </Modal>
    </StoreLayout>
  )
}

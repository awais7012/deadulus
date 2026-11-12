import { useState } from 'react'
import {
  Page, Header, CartButton, Hero, Section, Grid, ProductCard, Tabs, Input, Select,
  CartPanel, Modal, Footer, Art, Button, Empty, useCart, useFilter,
} from './kit.jsx'
import { products, categories, sizes } from './data'

export default function App() {
  const cart = useCart()
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [size, setSize] = useState('M')
  const [showCart, setShowCart] = useState(false)
  const [done, setDone] = useState(false)

  const byCategory = category === 'All' ? products : products.filter((p) => p.category === category)
  const visible = useFilter(byCategory, query, ['name', 'description'])

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Trailhead"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Gear for the long way round"
        subtitle="Honest outdoor basics, shipped in two days."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="🏔️" hue={210} ratio="16 / 9" label="Mountains" />}
      />
      <Section id="shop" title="Shop" subtitle="Pick a size, then add to cart.">
        <div className="stack">
          <Tabs items={categories} value={category} onChange={setCategory} />
          <Grid min={200}>
            <Input label="Search" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select label="Size" options={sizes} value={size} onChange={(e) => setSize(e.target.value)} />
          </Grid>
          {visible.length === 0 ? (
            <Empty message="No products match your search." />
          ) : (
            <Grid min={220}>
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} onAdd={(prod) => cart.add(prod, size)} />
              ))}
            </Grid>
          )}
        </div>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Trailhead is a small shop run by people who hike every weekend.</p>
      </Section>
      <Footer>© Trailhead. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        {done ? (
          <p>Thank you for your order!</p>
        ) : (
          <CartPanel cart={cart} title="Items" onCheckout={() => { cart.clear(); setDone(true) }} />
        )}
      </Modal>
    </Page>
  )
}

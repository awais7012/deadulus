import { useState } from 'react'
import {
  Page, Header, CartButton, Hero, Section, Grid, ProductCard, Tabs, Input, Select,
  CartPanel, Modal, Footer, Art, Button, Empty, useCart, useFilter,
} from './kit.jsx'
import { books } from './data'

export default function App() {
  const cart = useCart()
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState('price')
  const [sortOrder, setSortOrder] = useState('asc')
  const [showCart, setShowCart] = useState(false)

  const visible = useFilter(books, query, ['title', 'author'])
  const sorted = visible.sort((a, b) => {
    if (sortBy === 'price') {
      return sortOrder === 'asc' ? a.price - b.price : b.price - a.price
    }
    return 0
  })

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Bookstore"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Welcome to Our Bookstore"
        subtitle="Find your next great read."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="📚" hue={210} ratio="16 / 9" label="Books" />}
      />
      <Section id="shop" title="Shop" subtitle="Explore our wide selection of books.">
        <div className="stack">
          <Input label="Search" placeholder="Search books" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Select label="Sort by" options={['Price', 'Rating']} value={sortBy} onChange={(e) => setSortBy(e.target.value)} />
          <Select label="Order" options={['Ascending', 'Descending']} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          <Grid min={200}>
            {sorted.length === 0 ? (
              <Empty message="No books match your search." />
            ) : (
              <Grid min={220}>
                {sorted.map((b) => (
                  <ProductCard key={b.id} product={b} onAdd={(book) => cart.add(book)} />
                ))}
              </Grid>
            )}
          </Grid>
        </div>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Welcome to our cozy bookstore. Find your next great read among our diverse collection.</p>
      </Section>
      <Footer>© Bookstore. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} title="Items" onCheckout={() => { cart.clear(); setShowCart(false) }} />
      </Modal>
    </Page>
  )
}

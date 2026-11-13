import { useState } from 'react'
import {
  Page, Header, CartButton, Hero, Section, Grid, ProductCard, Tabs, Input, Button,
  CartPanel, Modal, Footer, Art, useCart, useFilter, useSort,
} from './kit.jsx'
import { books } from './data'

export default function App() {
  const cart = useCart()
  const [query, setQuery] = useState('')
  const [sortByPrice, setSortByPrice] = useState(false)
  const [showCart, setShowCart] = useState(false)

  const visible = useFilter(books, query, ['title', 'author'])
  const sorted = useSort(visible, sortByPrice ? 'price' : null)

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Bookstore"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Find your next great read"
        subtitle="A world of stories waiting for you."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="📚" hue={210} ratio="16 / 9" label="Books" />}
      />
      <Section id="shop" title="Shop" subtitle="Browse our wide selection of books.">
        <div className="stack">
          <Input label="Search" placeholder="Search books" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Button variant="primary" onClick={() => setSortByPrice(!sortByPrice)}>
            {sortByPrice ? 'Sort by price (high to low)' : 'Sort by price (low to high)'}
          </Button>
          <Grid min={200}>
            {sorted.length === 0 ? (
              <Empty message="No books match your search." />
            ) : (
              <Grid min={220}>
                {sorted.map((book) => (
                  <ProductCard key={book.id} product={book} onAdd={(prod) => cart.add(prod)} />
                ))}
              </Grid>
            )}
          </Grid>
        </div>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Welcome to our bookstore. Find your next great adventure in words.</p>
      </Section>
      <Footer>© Bookstore. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} title="Items" onCheckout={() => { cart.clear(); setShowCart(false) }} />
      </Modal>
    </Page>
  )
}

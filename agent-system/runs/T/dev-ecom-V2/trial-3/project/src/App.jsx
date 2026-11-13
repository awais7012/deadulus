import { useState } from 'react'
import {
  Page, Header, CartButton, Hero, Section, Grid, ProductCard, CartPanel, Modal, Footer, Art, Button, Empty, useCart,
} from './kit.jsx'
import { products } from './data'

export default function App() {
  const cart = useCart()
  const [showCart, setShowCart] = useState(false)

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Sneaker Store"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="The best sneakers for your every step"
        subtitle="High-quality sneakers for every occasion."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="👟" hue={210} ratio="16 / 9" label="Sneakers" />}
      />
      <Section id="shop" title="Shop" subtitle="Choose a size, then add to cart.">
        <Grid min={200}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={(prod, size) => cart.add(prod, size)} />
          ))}
        </Grid>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Welcome to Sneaker Store. We offer the best sneakers at the best prices.</p>
      </Section>
      <Footer>© Sneaker Store. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} title="Items" onCheckout={() => cart.clear()} />
      </Modal>
    </Page>
  )
}

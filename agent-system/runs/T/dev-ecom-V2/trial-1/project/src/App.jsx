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
        brand="Sneaker Haven"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Step into Comfort"
        subtitle="Elevate your style with our premium sneakers."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="👟" hue={210} ratio="16 / 9" label="Sneakers" />}
      />
      <Section id="shop" title="Shop" subtitle="Choose your perfect pair.">
        <Grid min={200}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={(prod, size) => cart.add(prod, size)} />
          ))}
        </Grid>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Sneaker Haven is your one-stop shop for the latest and greatest sneakers.</p>
      </Section>
      <Footer>© Sneaker Haven. Free shipping on orders over $100.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} title="Items" onCheckout={() => { cart.clear(); setShowCart(false) }} />
      </Modal>
    </Page>
  )
}

import React, { useState } from 'react';
import { Page, Header, CartButton, Hero, Section, Grid, ProductCard, Tabs, Button, CartPanel, Modal, Footer, Art, useCart } from './kit.jsx';
import { products } from './data';

const roasts = ['All', 'Dark', 'Medium', 'Light'];

export default function App() {
  const cart = useCart();
  const [roast, setRoast] = useState('All');
  const [showCart, setShowCart] = useState(false);

  const filteredProducts = products.filter(p => roast === 'All' || p.roast === roast);

  return (
    <Page theme="warm-coffee">
      <Header
        brand="Java Bean Co."
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Sip into Something Comfortable"
        subtitle="Freshly roasted coffee for your every day."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="☕️" hue={210} ratio="16 / 9" label="Coffee" />}
      />
      <Section id="shop" title="Shop" subtitle="Find your perfect roast.">
        <Tabs items={roasts} value={roast} onChange={setRoast} />
        <Grid min={200}>
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} onAdd={(prod) => cart.add(prod)} />
          ))}
        </Grid>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Java Bean Co. is dedicated to bringing you the finest coffee from around the world.</p>
      </Section>
      <Footer>© Java Bean Co. All rights reserved.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} onCheckout={() => { cart.clear(); setShowCart(false) }} />
      </Modal>
    </Page>
  );
}

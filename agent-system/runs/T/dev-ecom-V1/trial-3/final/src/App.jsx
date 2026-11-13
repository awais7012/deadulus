import { useState } from 'react';
import { Page, Header, CartButton, Hero, Section, Grid, ProductCard, Tabs, Button, CartPanel, Modal, Footer, Art, useCart, useFilter } from './kit.jsx';
import { products, roastLevels } from './data';

export default function App() {
  const cart = useCart();
  const [roast, setRoast] = useState('All');
  const [query, setQuery] = useState('');
  const [showCart, setShowCart] = useState(false);

  const byRoast = roast === 'All' ? products : products.filter((p) => p.roast === roast);
  const visible = useFilter(byRoast, query, ['name', 'description']);

  return (
    <Page theme="warm-coffee">
      <Header
        brand="Java Bean Co."
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Fresh Roast Coffee"
        subtitle="Savor the aroma of freshly roasted coffee."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="☕️" hue={210} ratio="16 / 9" label="Coffee" />}
      />
      <Section id="shop" title="Shop" subtitle="Pick your perfect roast and weight.">
        <div className="stack">
          <Tabs items={roastLevels} value={roast} onChange={setRoast} />
          <Grid min={200}>
            <Input label="Search" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
          </Grid>
          {visible.length === 0 ? (
            <Empty message="No products match your search." />
          ) : (
            <Grid min={220}>
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} onAdd={(prod) => cart.add(prod)} />
              ))}
            </Grid>
          )}
        </div>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Java Bean Co. is dedicated to bringing you the finest coffee from around the world.</p>
      </Section>
      <Footer>© Java Bean Co. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} title="Items" onCheckout={() => { cart.clear(); setShowCart(false) }} />
      </Modal>
    </Page>
  );
}

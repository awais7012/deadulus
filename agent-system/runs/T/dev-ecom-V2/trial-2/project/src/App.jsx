import { useState } from 'react';
import { Page, Header, CartButton, Hero, Section, Grid, ProductCard, CartPanel, Modal, Footer, Art, Button } from './kit.jsx';
import { products } from './data';

const useCart = () => {
  const [cart, setCart] = useState([]);

  const add = (product, size) => {
    setCart(prevCart =>
      prevCart.some(item => item.id === product.id && item.size === size)
        ? prevCart.map(item =>
            item.id === product.id && item.size === size
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        : [...prevCart, { ...product, size, quantity: 1 }]
    );
  };

  const remove = (id, size) => {
    setCart(prevCart =>
      prevCart.filter(item => item.id !== id || item.size !== size)
    );
  };

  const setQty = (id, size, qty) => {
    setCart(prevCart =>
      prevCart.map(item =>
        item.id === id && item.size === size ? { ...item, quantity: qty } : item
      )
    );
  };

  const clear = () => {
    setCart([]);
  };

  const lines = cart.map(item => ({
    id: item.id,
    name: item.name,
    brand: item.brand,
    size: item.size,
    price: item.price,
    quantity: item.quantity,
    total: item.price * item.quantity,
  }));

  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const total = lines.reduce((total, line) => total + line.total, 0);

  return { cart, lines, count, total, add, remove, setQty, clear };
};

export default function App() {
  const cart = useCart();
  const [showCart, setShowCart] = useState(false);

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Sneaker Store"
        links={[{ label: 'Shop', href: '#shop' }, { label: 'About', href: '#about' }]}
        right={<CartButton count={cart.count} onClick={() => setShowCart(true)} />}
      />
      <Hero
        title="Find your perfect pair"
        subtitle="Shop the latest in sneaker fashion."
        actions={<Button onClick={() => document.getElementById('shop').scrollIntoView()}>Shop now</Button>}
        art={<Art emoji="👟" hue={210} ratio="16 / 9" label="Sneakers" />}
      />
      <Section id="shop" title="Shop" subtitle="Choose a size, then add to cart.">
        <Grid min={200}>
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              onAdd={(size) => cart.add(product, size)}
            />
          ))}
        </Grid>
      </Section>
      <Section id="about" title="About">
        <p className="muted">Welcome to Sneaker Store, where we bring you the latest in sneaker fashion.</p>
      </Section>
      <Footer>© Sneaker Store. Free returns within 30 days.</Footer>
      <Modal open={showCart} title="Your cart" onClose={() => setShowCart(false)}>
        <CartPanel cart={cart} onCheckout={() => cart.clear()} />
      </Modal>
    </Page>
  );
}

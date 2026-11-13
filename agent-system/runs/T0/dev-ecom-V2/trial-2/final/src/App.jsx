import React, { useState } from 'react';
import { Page, Header, CartButton, Hero, Section, Grid, Card, Button, Art } from './kit.jsx';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);

  const addToCart = (id, size) => {
    setCart(prevCart => {
      const existingItem = prevCart[id];
      if (existingItem) {
        return {
          ...prevCart,
          [id]: { ...existingItem, qty: existingItem.qty + 1 },
        };
      } else {
        return {
          ...prevCart,
          [id]: { size, qty: 1 },
        };
      }
    });
  };

  const removeFromCart = (id) => {
    setCart(prevCart => {
      const newCart = { ...prevCart };
      delete newCart[id];
      return newCart;
    });
  };

  const updateCartItem = (id, size) => {
    setCart(prevCart => ({
      ...prevCart,
      [id]: { ...prevCart[id], size },
    }));
  };

  const total = Object.values(cart).reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <Page theme="sunset-coral">
      <Header
        brand="Sneaker Haven"
        right={<CartButton count={Object.values(cart).reduce((acc, item) => acc + item.qty, 0)} onClick={() => setCartOpen(true)} />}
      />
      <Hero
        title="Welcome to Sneaker Haven"
        subtitle="Find your perfect pair"
        actions={[
          <Button variant="primary" onClick={() => setCartOpen(true)}>View Cart</Button>,
        ]}
        art={<Art emoji="👟" hue={0} ratio={1} />}
      />
      <Section id="products" title="Featured Sneakers">
        <Grid min={2}>
          {products.map(product => (
            <Card key={product.id}>
              <Art emoji={product.emoji} hue={0} ratio={1} />
              <div>
                <h3>{product.name}</h3>
                <p>{product.brand}</p>
                <p>${product.price.toFixed(2)}</p>
                <Button variant="primary" onClick={() => setCartOpen(true)}>Select Size</Button>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      {cartOpen && (
        <Modal open={cartOpen} title="Cart" onClose={() => setCartOpen(false)}>
          <CartPanel cart={cart} onCheckout={() => {
            alert('Thank you for your order!');
            setCart({});
          }} />
        </Modal>
      )}
    </Page>
  );
};

export default App;

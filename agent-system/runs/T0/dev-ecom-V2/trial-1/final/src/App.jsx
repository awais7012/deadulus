import React, { useState } from 'react';
import { Page, Header, CartButton, Hero, Section, Grid, Card, Button, Art, Input } from './kit.jsx';
import { products } from './data';

const App = () => {
  const [cart, setCart] = useState({});
  const [selectedSize, setSelectedSize] = useState(null);

  const addToCart = (product) => {
    if (!selectedSize) {
      alert('Please select a size');
      return;
    }
    setCart((prevCart) => ({
      ...prevCart,
      [product.id]: { ...prevCart[product.id], size: selectedSize, qty: (prevCart[product.id]?.qty || 0) + 1 },
    }));
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      delete newCart[productId];
      return newCart;
    });
  };

  const updateCartQty = (productId, qty) => {
    setCart((prevCart) => ({
      ...prevCart,
      [productId]: { ...prevCart[productId], qty: Math.max(1, qty) },
    }));
  };

  const total = Object.values(cart).reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <Page theme="calm-indigo">
      <Header brand="Sneaker Store" right={<CartButton count={Object.values(cart).reduce((acc, item) => acc + item.qty, 0)} onClick={() => {}} />} />
      <Hero title="Welcome to Sneaker Store" subtitle="Find your perfect pair" actions={<Button variant="primary" onClick={() => {}}}>Shop Now</Button>} art={<Art emoji="👟" hue={0} ratio={1} />} />
      <Section id="products" title="Featured Sneakers" subtitle="Explore our latest arrivals">
        <Grid min={2}>
          {products.map((product) => (
            <Card key={product.id} hover flush>
              <Art emoji={product.emoji} hue={0} ratio={1} />
              <div>
                <h3>{product.name}</h3>
                <p>{product.brand}</p>
                <p>${product.price}</p>
                <Input
                  label="Size"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  options={product.sizes.map((size) => ({ label: size, value: size }))}
                />
                <Button variant="primary" onClick={() => addToCart(product)}>
                  Add to Cart
                </Button>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <CartPanel cart={cart} onCheckout={() => {}} />
    </Page>
  );
};

export default App;

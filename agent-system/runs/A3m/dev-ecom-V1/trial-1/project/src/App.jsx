import React, { useState } from 'react';
import { products } from './data';
import ProductCard from './ProductCard';
import CartItem from './CartItem';
import FilterChips from './FilterChips';

const App = () => {
  const [cart, setCart] = useState({});
  const [filters, setFilters] = useState([]);

  const addToCart = (product) => {
    if (cart[product.id]) {
      setCart({ ...cart, [product.id]: cart[product.id] + 1 });
    } else {
      setCart({ ...cart, [product.id]: 1 });
    }
  };

  const removeFromCart = (id) => {
    const newCart = { ...cart };
    delete newCart[id];
    setCart(newCart);
  };

  const updateCartItemQuantity = (id, quantity) => {
    if (quantity > 0) {
      setCart({ ...cart, [id]: quantity });
    } else {
      removeFromCart(id);
    }
  };

  const filteredProducts = products.filter(product => filters.length === 0 || filters.includes(product.roast));

  return (
    <div className="app">
      <FilterChips filters={filters} setFilters={setFilters} />
      <div className="product-grid">
        {filteredProducts.map(product => (
          <ProductCard key={product.id} product={product} addToCart={addToCart} />
        ))}
      </div>
      <div className="cart-panel">
        <h2>Cart</h2>
        {Object.keys(cart).map(id => (
          <CartItem
            key={id}
            item={products.find(product => product.id === parseInt(id))}
            updateCartItemQuantity={updateCartItemQuantity}
            removeFromCart={removeFromCart}
          />
        ))}
        <p>Total: ${Object.keys(cart).reduce((total, id) => total + cart[id] * products.find(product => product.id === parseInt(id)).price, 0)}</p>
      </div>
    </div>
  );
};

export default App;
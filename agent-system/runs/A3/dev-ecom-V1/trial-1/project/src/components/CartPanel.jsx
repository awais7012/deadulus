import React from 'react';
import CartItem from './CartItem';

const CartPanel = ({ cart, increaseQuantity, decreaseQuantity, removeItem, total }) => {
  return (
    <div className="cart-panel">
      <h2>Cart</h2>
      {cart.map(item => (
        <CartItem
          key={item.id}
          item={item}
          increaseQuantity={increaseQuantity}
          decreaseQuantity={decreaseQuantity}
          removeItem={removeItem}
        />
      ))}
      <p>Total: ${total}</p>
    </div>
  );
};

export default CartPanel;
import React from 'react';

const CartPanel = ({ cartItems, removeFromCart, increaseQuantity, decreaseQuantity }) => {
  return (
    <div className="cart-panel">
      <h2>Cart</h2>
      {cartItems.length > 0 ? (
        <ul>
          {cartItems.map(item => (
            <li key={item.id}>
              {item.name} - ${item.price.toFixed(2)} x {item.qty}
              <button onClick={() => decreaseQuantity(item.id)}>-</button>
              <button onClick={() => increaseQuantity(item.id)}>+</button>
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Your cart is empty.</p>
      )}
      <div className="total">Total: ${cartItems.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2)}</div>
      <button>Checkout</button>
    </div>
  );
};

export default CartPanel;

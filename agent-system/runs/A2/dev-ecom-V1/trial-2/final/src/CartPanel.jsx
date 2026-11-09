import React from 'react';

const CartPanel = ({ cart, onIncrease, onDecrease, onRemove }) => {
  return (
    <div className="cart-panel">
      <h3>Cart</h3>
      {cart.length > 0 ? (
        <ul>
          {cart.map(item => (
            <li key={item.id}>
              {item.name} x {item.qty} - ${item.price * item.qty.toFixed(2)}
              <button onClick={() => onDecrease(item.id)}>-</button>
              <button onClick={() => onIncrease(item.id)}>+</button>
              <button onClick={() => onRemove(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Your cart is empty.</p>
      )}
      <p>Subtotal: ${cart.reduce((total, item) => total + item.price * item.qty, 0).toFixed(2)}</p>
      <button>Checkout</button>
    </div>
  );
};

export default CartPanel;

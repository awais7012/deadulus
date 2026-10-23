import React from 'react';

const CartPanel = ({ cart, onIncreaseQuantity, onDecreaseQuantity, onRemoveItem }) => {
  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="cart-panel">
      <h2>Shopping Cart</h2>
      {cart.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <div className="cart-items">
          {cart.map(item => (
            <div key={item.id} className="cart-item">
              <img src={item.image} alt={item.name} />
              <div className="item-details">
                <h4>{item.name}</h4>
                <p>${item.price.toFixed(2)} x {item.quantity}</p>
              </div>
              <div className="quantity-controls">
                <button onClick={() => onDecreaseQuantity(item.id)}>-</button>
                <span>{item.quantity}</span>
                <button onClick={() => onIncreaseQuantity(item.id)}>+</button>
              </div>
              <button onClick={() => onRemoveItem(item.id)}>Remove</button>
            </div>
          ))}
        </div>
      )}
      <div className="cart-total">
        <h3>Total: ${total.toFixed(2)}</h3>
      </div>
    </div>
  );
};

export default CartPanel;

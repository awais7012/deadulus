import React from 'react';

const CartPanel = ({ cartItems, removeFromCart }) => {
  const subtotal = cartItems.reduce((total, item) => total + item.qty * item.price, 0);

  return (
    <div className="cart-panel">
      <button className="cart-count" onClick={() => document.querySelector('.cart-items').classList.toggle('open')}>
        {cartItems.length}
      </button>
      <div className="cart-items">
        {cartItems.length > 0 ? (
          cartItems.map(item => (
            <div key={item.id} className="cart-item">
              <div>{item.name}</div>
              <div className="quantity">
                <button onClick={() => removeFromCart(item.id)}>−</button>
                <span>{item.qty}</span>
                <button onClick={() => addToCart(item.id)}>+</button>
              </div>
              <div className="total">${(item.qty * item.price).toFixed(2)}</div>
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </div>
          ))
        ) : (
          <div className="empty-state">Your cart is empty</div>
        )}
        <div className="subtotal">Subtotal: ${subtotal.toFixed(2)}</div>
        <button className="checkout">Checkout</button>
      </div>
    </div>
  );
};

export default CartPanel;

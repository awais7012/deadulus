import React from 'react';

const CartPanel = ({ cartItems, removeFromCart, updateCartItem }) => {
  const subtotal = cartItems.reduce((total, item) => total + item.price * item.qty, 0);

  return (
    <div className="cart-panel">
      <h2>Cart</h2>
      {cartItems.length > 0 ? (
        <div>
          {cartItems.map(item => (
            <CartItem
              key={item.id}
              item={item}
              removeFromCart={removeFromCart}
              updateCartItem={updateCartItem}
            />
          ))}
          <p>Subtotal: ${subtotal.toFixed(2)}</p>
          <button>Checkout</button>
        </div>
      ) : (
        <p>Your cart is empty.</p>
      )}
    </div>
  );
};

export default CartPanel;

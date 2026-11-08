import React from 'react';

const Cart = ({ cart, removeFromCart, increaseQuantity, decreaseQuantity }) => {
  return (
    <div className="cart">
      <h2>Cart</h2>
      <ul>
        {cart.map(item => (
          <li key={item.id}>
            {item.name} - {item.quantity} x ${item.price} = ${item.quantity * item.price}
            <button onClick={() => increaseQuantity(item)}>+</button>
            <button onClick={() => decreaseQuantity(item)}>-</button>
            <button onClick={() => removeFromCart(item)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Total: ${cart.reduce((acc, item) => acc + item.quantity * item.price, 0)}</p>
    </div>
  );
};

export default Cart;

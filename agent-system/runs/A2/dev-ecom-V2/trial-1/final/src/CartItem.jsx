import React from 'react';

const CartItem = ({ item, removeFromCart, increaseQuantity, decreaseQuantity }) => {
  return (
    <div className="cart-item">
      <p>{item.name}</p>
      <p>Size: {item.size}</p>
      <p>Price: ${item.price.toFixed(2)}</p>
      <div>
        <button onClick={() => decreaseQuantity(item.id)}>-</button>
        <span>{item.qty}</span>
        <button onClick={() => increaseQuantity(item.id)}>+</button>
      </div>
      <button onClick={() => removeFromCart(item.id)}>Remove</button>
    </div>
  );
};

export default CartItem;

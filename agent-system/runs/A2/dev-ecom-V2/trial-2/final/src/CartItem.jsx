import React from 'react';

const CartItem = ({ item, removeFromCart, updateCartItem }) => {
  const handleIncrease = () => {
    updateCartItem(item.id, item.qty + 1);
  };

  const handleDecrease = () => {
    if (item.qty > 1) {
      updateCartItem(item.id, item.qty - 1);
    } else {
      removeFromCart(item.id);
    }
  };

  return (
    <div className="cart-item">
      <p>{item.name}</p>
      <p>Size: {item.size}</p>
      <p>Price: ${item.price.toFixed(2)}</p>
      <div>
        <button onClick={handleDecrease}>-</button>
        <span>{item.qty}</span>
        <button onClick={handleIncrease}>+</button>
      </div>
      <button onClick={() => removeFromCart(item.id)}>Remove</button>
    </div>
  );
};

export default CartItem;

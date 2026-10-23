import React from  'react';

const Cart = ({ items, onUpdateCart }) => {
  const handleIncreaseQuantity = (item) => {
    const updatedItems = items.map((cartItem) =>
      cartItem.id === item.id ? { ...item, quantity: item.quantity + 1 } : cartItem
    );
    onUpdateCart(updatedItems);
  };

  const handleDecreaseQuantity = (item) => {
    const updatedItems = items.map((cartItem) =>
      cartItem.id === item.id
        ? { ...item, quantity: item.quantity > 1 ? item.quantity - 1 : 1 }
        : cartItem
    );
    onUpdateCart(updatedItems);
  };

  const handleRemoveItem = (item) => {
    const updatedItems = items.filter((cartItem) => cartItem.id !== item.id);
    onUpdateCart(updatedItems);
  };

  return (
    <div className="cart">
      <h2>Cart</h2>
      {items.map((item) => (
        <div key={item.id} className="cart-item">
          <img src={item.image} alt={item.name} />
          <h3>{item.name}</h3>
          <p>{item.price}</p>
          <div className="quantity">
            <button onClick={() => handleDecreaseQuantity(item)}>-</button>
            <span>{item.quantity || 1}</span>
            <button onClick={() => handleIncreaseQuantity(item)}>+</button>
          </div>
          <button onClick={() => handleRemoveItem(item)}>Remove</button>
        </div>
      ))}
      <p>Total: {items.reduce((total, item) => total + item.price * (item.quantity || 1), 0)}</p>
    </div>
  );
};

export default Cart;

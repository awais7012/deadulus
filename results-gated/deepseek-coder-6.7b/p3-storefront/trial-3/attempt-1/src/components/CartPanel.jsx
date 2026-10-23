import React from 'react';

const CartPanel = ({ items, updateItem, removeItem }) => {
  return (
    <div className="cart-panel">
      <h2>Cart</h2>
      {items.map((item) => (
        <div key={item.id} className="cart-item">
          <h3>{item.name}</h3>
          <p>${item.price}</p>
          <input
            type="number"
            value={item.quantity || 1}
            onChange={(e) => updateItem(item, e.target.value)}
          />
          <button onClick={() => removeItem(item)}>Remove</button>
        </div>
      ))}
      <p>Total: ${items.reduce((total, item) => total + item.price * (item.quantity || 1), 0)}</p>
    </div>
  );
};

export default CartPanel;

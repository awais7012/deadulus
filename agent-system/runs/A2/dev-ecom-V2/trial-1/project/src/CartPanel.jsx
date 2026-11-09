import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { removeFromCart, increaseQuantity, decreaseQuantity } from './cartSlice';

const CartPanel = () => {
  const cartItems = useSelector((state) => state.cart.items);
  const dispatch = useDispatch();

  const removeFromCartHandler = (id) => {
    dispatch(removeFromCart(id));
  };

  const increaseQuantityHandler = (id) => {
    dispatch(increaseQuantity(id));
  };

  const decreaseQuantityHandler = (id) => {
    dispatch(decreaseQuantity(id));
  };

  const totalPrice = cartItems.reduce((total, item) => total + item.price * item.qty, 0);

  return (
    <div className="cart-panel">
      <h2>Cart</h2>
      {cartItems.length > 0 ? (
        <ul>
          {cartItems.map((item) => (
            <li key={item.id}>
              <CartItem
                item={item}
                removeFromCart={removeFromCartHandler}
                increaseQuantity={increaseQuantityHandler}
                decreaseQuantity={decreaseQuantityHandler}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p>Your cart is empty.</p>
      )}
      <p>Total: ${totalPrice.toFixed(2)}</p>
      <button>Checkout</button>
    </div>
  );
};

export default CartPanel;

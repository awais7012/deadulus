import { useState, useEffect } from 'react';

const App = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    // Simulate fetching products
    setProducts([
      { id: 1, name: 'Wireless Headphones', price: 89.99, image: 'https://picsum.photos/seed/1/300/200' },
      { id: 2, name: 'Smartwatch Pro', price: 129.99, image: 'https://picsum.photos/seed/2/300/200' },
      { id: 3, name: 'Bluetooth Speaker', price: 49.99, image: 'https://picsum.photos/seed/3/300/200' },
      { id: 4, name: 'E-Reader', price: 149.99, image: 'https://picsum.photos/seed/4/300/200' },
      { id: 5, name: 'Smart Fitness Tracker', price: 59.99, image: 'https://picsum.photos/seed/5/300/200' },
      { id: 6, name: 'Noise-Canceling Earbuds', price: 79.99, image: 'https://picsum.photos/seed/6/300/200' },
      { id: 7, name: 'Portable Power Bank', price: 29.99, image: 'https://picsum.photos/seed/7/300/200' },
      { id: 8, name: 'Smart Ring', price: 99.99, image: 'https://picsum.photos/seed/8/300/200' }
    ]);
  }, []);

  useEffect(() => {
    const calculateTotal = () => {
      const total = cart.reduce((sum, item) => {
        return sum + (item.price * item.quantity);
      }, 0);
      setTotal(total);
    };
    calculateTotal();
  }, [cart]);

  const addToCart = (product) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === product.id);
      if (existingItem) {
        return prevCart.map(item => 
          item.id === product.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      } else {
        return [...prevCart, { ...product, quantity: 1 }];
      }
    });
  };

  const updateQuantity = (productId, newQuantity) => {
    setCart(prevCart => 
      prevCart.map(item => 
        item.id === productId 
          ? { ...item, quantity: newQuantity } 
          : item
      )
    );
  };

  const removeItem = (productId) => {
    setCart(prevCart => 
      prevCart.filter(item => item.id !== productId)
    );
  };

  return (
    <div className="app">
      <div className="product-grid">
        {products.map(product => (
          <div key={product.id} className="product-card">
            <img src={product.image} alt={product.name} className="product-image" />
            <div className="product-info">
              <h3 className="product-name">{product.name}</h3>
              <p className="product-price">${product.price.toFixed(2)}</p>
              <button 
                className="add-to-cart-btn" 
                onClick={() => addToCart(product)}
              >
                Add to Cart
              </button>
            </div>
          </div>
        ))}
      </div>
      
      <div className="cart-panel">
        <div className="cart-header">
          <h2>Shopping Cart</h2>
          <span className="cart-total">Total: ${total.toFixed(2)}</span>
        </div>
        {cart.length === 0 ? (
          <p className="empty-cart">Your cart is empty</p>
        ) : (
          <div className="cart-items">
            {cart.map(item => (
              <div key={item.id} className="cart-item">
                <div className="cart-item-content">
                  <img src={item.image} alt={item.name} className="cart-item-image" />
                  <div className="cart-item-details">
                    <h4>{item.name}</h4>
                    <p>${item.price.toFixed(2)} x {item.quantity}</p>
                  </div>
                </div>
                <div className="cart-item-actions">
                  <button 
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button 
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                  <button 
                    className="remove-btn" 
                    onClick={() => removeItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;

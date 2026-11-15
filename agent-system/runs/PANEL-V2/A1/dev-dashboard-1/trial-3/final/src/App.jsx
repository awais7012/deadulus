import React, { useState } from 'react';
import { stats, products, months } from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = products.filter(product => 
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSort = (column) => {
    // Implement sorting logic here
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <button onClick={() => setActiveTab('Overview')}>Overview</button>
          <button onClick={() => setActiveTab('Products')}>Products</button>
          <button onClick={() => setActiveTab('Orders')}>Orders</button>
        </nav>
      </header>
      <main className="main">
        {activeTab === 'Overview' && (
          <div className="overview">
            <div className="stat-card">
              <h2>Revenue</h2>
              <p>${stats.revenue.toFixed(2)}</p>
            </div>
            <div className="stat-card">
              <h2>Orders</h2>
              <p>{stats.orders}</p>
            </div>
            <div className="stat-card">
              <h2>Customers</h2>
              <p>{stats.customers}</p>
            </div>
            <div className="stat-card">
              <h2>Refund Rate</h2>
              <p>{stats.refundRate}%</p>
            </div>
            <div className="chart">
              {months.map((month, index) => (
                <div key={index} className="bar" style={{ height: `${Math.random() * 50 + 50}%` }}>
                  {month}
                </div>
              ))}
            </div>
          </div>
        )}
        {activeTab === 'Products' && (
          <div className="products">
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('name')}>Name</th>
                  <th onClick={() => handleSort('category')}>Category</th>
                  <th onClick={() => handleSort('price')}>Price</th>
                  <th onClick={() => handleSort('stock')}>Stock</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                      <td>${product.price.toFixed(2)}</td>
                      <td>{product.stock}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4">No products match</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {activeTab === 'Orders' && (
          <div className="orders">
            {/* Implement orders section */}
          </div>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Shop Analytics</p>
      </footer>
    </div>
  );
};

export default App;

import React, { useState } from 'react';
import data from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchTerm, setSearchTerm] = useState('');

  const handleTabChange = (tab) => {
    setActiveTab(tab);
  };

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
  };

  const filteredProducts = data.products.filter((product) =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortProducts = (key) => {
    const sortedProducts = [...filteredProducts].sort((a, b) => {
      if (a[key] < b[key]) return -1;
      if (a[key] > b[key]) return 1;
      return 0;
    });
    setFilteredProducts(sortedProducts);
  };

  return (
    <div className="container">
      <header className="header">
        <h1>{data.shopName}</h1>
        <nav className="nav">
          <a href="#" onClick={() => handleTabChange('Overview')} className={activeTab === 'Overview' ? 'active' : ''}>Overview</a>
          <a href="#" onClick={() => handleTabChange('Products')} className={activeTab === 'Products' ? 'active' : ''}>Products</a>
          <a href="#" onClick={() => handleTabChange('Orders')} className={activeTab === 'Orders' ? 'active' : ''}>Orders</a>
        </nav>
      </header>
      {activeTab === 'Overview' && (
        <div className="stats">
          <div className="stat-card">
            <h2>Revenue</h2>
            <p>${data.stats.revenue.toFixed(2)}</p>
          </div>
          <div className="stat-card">
            <h2>Orders</h2>
            <p>{data.stats.orders}</p>
          </div>
          <div className="stat-card">
            <h2>Customers</h2>
            <p>{data.stats.customers}</p>
          </div>
          <div className="stat-card">
            <h2>Refund Rate</h2>
            <p>{data.stats.refundRate}%</p>
          </div>
        </div>
      )}
      {activeTab === 'Products' && (
        <div className="table-container">
          <input type="text" placeholder="Search products..." value={searchTerm} onChange={handleSearchChange} />
          <table className="table">
            <thead>
              <tr>
                <th onClick={() => sortProducts('name')}>Name</th>
                <th onClick={() => sortProducts('category')}>Category</th>
                <th onClick={() => sortProducts('price')}>Price</th>
                <th onClick={() => sortProducts('stock')}>Stock</th>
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
                <tr className="empty">
                  <td colSpan="4">No products match</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {activeTab === 'Orders' && (
        <div className="chart">
          <h3>Last 6 Months</h3>
          <div>
            <span>Jan</span>
            <div>
              <div style={{ width: '20%' }}></div>
            </div>
          </div>
          <div>
            <span>Feb</span>
            <div>
              <div style={{ width: '30%' }}></div>
            </div>
          </div>
          <div>
            <span>Mar</span>
            <div>
              <div style={{ width: '25%' }}></div>
            </div>
          </div>
          <div>
            <span>Apr</span>
            <div>
              <div style={{ width: '35%' }}></div>
            </div>
          </div>
          <div>
            <span>May</span>
            <div>
              <div style={{ width: '20%' }}></div>
            </div>
          </div>
          <div>
            <span>Jun</span>
            <div>
              <div style={{ width: '40%' }}></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

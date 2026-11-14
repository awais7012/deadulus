import React, { useState } from 'react';
import data from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState(null);

  const filteredProducts = data.products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sortColumn === null) return 0;
    const aValue = a[sortColumn].toString().toLowerCase();
    const bValue = b[sortColumn].toString().toLowerCase();
    if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>{data.shopName}</h1>
        <nav>
          <button onClick={() => setActiveTab('Overview')}>Overview</button>
          <button onClick={() => setActiveTab('Products')}>Products</button>
          <button onClick={() => setActiveTab('Orders')}>Orders</button>
        </nav>
      </header>
      <main className="main">
        {activeTab === 'Overview' && (
          <div className="stats">
            <div className="stat">
              <div className="label">Revenue</div>
              <div className="value">${data.stats.revenue.toFixed(2)}</div>
            </div>
            <div className="stat">
              <div className="label">Orders</div>
              <div className="value">{data.stats.orders}</div>
            </div>
            <div className="stat">
              <div className="label">Customers</div>
              <div className="value">{data.stats.customers}</div>
            </div>
            <div className="stat">
              <div className="label">Refund Rate</div>
              <div className="value">{data.stats.refundRate}%</div>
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
                {sortedProducts.length > 0 ? (
                  sortedProducts.map((product) => (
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
            <h2>Orders</h2>
            <p>No orders to display</p>
          </div>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Java Brew. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;

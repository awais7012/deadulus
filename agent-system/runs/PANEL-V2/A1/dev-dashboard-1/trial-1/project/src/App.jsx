import React, { useState } from 'react';
import { stats, products, months } from './data.js';

const App = () => {
  const [activeSection, setActiveSection] = useState('Overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortOrder, setSortOrder] = useState(null);

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sortColumn === 'name') {
      return sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
    } else if (sortColumn === 'category') {
      return sortOrder === 'asc' ? a.category.localeCompare(b.category) : b.category.localeCompare(a.category);
    } else if (sortColumn === 'price') {
      return sortOrder === 'asc' ? a.price - b.price : b.price - a.price;
    } else if (sortColumn === 'stock') {
      return sortOrder === 'asc' ? a.stock - b.stock : b.stock - a.stock;
    }
    return 0;
  });

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortOrder('asc');
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <button onClick={() => setActiveSection('Overview')}>Overview</button>
          <button onClick={() => setActiveSection('Products')}>Products</button>
          <button onClick={() => setActiveSection('Orders')}>Orders</button>
        </nav>
      </header>
      <main className="main">
        {activeSection === 'Overview' && (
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
                <div key={index} className="bar" style={{ height: `${(stats.revenue / 6000) * 100}%` }}>
                  {month}
                </div>
              ))}
            </div>
          </div>
        )}
        {activeSection === 'Products' && (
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
        {activeSection === 'Orders' && (
          <div className="orders">
            <h2>Orders</h2>
            <p>Coming soon...</p>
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

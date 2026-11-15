import React, { useState, useMemo } from 'react';
import { stats, products, months } from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const filteredProducts = useMemo(() => {
    return products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [searchQuery]);

  const sortedProducts = useMemo(() => {
    return filteredProducts.slice().sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
      if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredProducts, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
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
            <StatCard label="Revenue" value={stats.revenue} />
            <StatCard label="Orders" value={stats.orders} />
            <StatCard label="Customers" value={stats.customers} />
            <StatCard label="Refund Rate" value={stats.refundRate} />
          </div>
        )}
        {activeTab === 'Products' && (
          <div className="products">
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
                  sortedProducts.map(p => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{p.category}</td>
                      <td>${p.price.toFixed(2)}</td>
                      <td>{p.stock}</td>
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
            <p>No orders data available</p>
          </div>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Coffee Shop Analytics</p>
      </footer>
    </div>
  );
};

const StatCard = ({ label, value }) => (
  <div className="stat-card">
    <h3>{label}</h3>
    <p>${value.toFixed(2)}</p>
  </div>
);

export default App;

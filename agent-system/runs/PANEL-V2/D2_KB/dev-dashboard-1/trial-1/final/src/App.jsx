import React, { useState } from 'react';
import { stats, products, months } from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [search, setSearch] = useState('');

  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const handleSort = (key) => {
    setProducts(prevProducts => {
      const isAscending = prevProducts[0][key] < prevProducts[1][key];
      return [...prevProducts].sort((a, b) => isAscending ? a[key] - b[key] : b[key] - a[key]);
    });
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <button onClick={() => setActiveTab('Overview')} className={activeTab === 'Overview' ? 'active' : ''}>Overview</button>
          <button onClick={() => setActiveTab('Products')} className={activeTab === 'Products' ? 'active' : ''}>Products</button>
          <button onClick={() => setActiveTab('Orders')} className={activeTab === 'Orders' ? 'active' : ''}>Orders</button>
        </nav>
      </header>
      <main className="main">
        {activeTab === 'Overview' && (
          <div className="stats">
            <Stat label="Revenue" value={stats.revenue} />
            <Stat label="Orders" value={stats.orders} />
            <Stat label="Customers" value={stats.customers} />
            <Stat label="Refund Rate" value={stats.refundRate} />
          </div>
        )}
        {activeTab === 'Products' && (
          <div className="product-table">
            <div className="search">
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..." />
            </div>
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
                  filteredProducts.map(p => (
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
          <div className="bar-chart">
            {months.map((month, index) => (
              <div key={month} className="bar" style={{ height: `${Math.random() * 100}px` }}>
                {month}
              </div>
            ))}
          </div>
        )}
      </main>
      <footer className="footer">
        &copy; 2023 Coffee Shop Analytics
      </footer>
    </div>
  );
};

const Stat = ({ label, value }) => (
  <div className="stat">
    <h2>{label}</h2>
    <p>${value.toFixed(2)}</p>
  </div>
);

export default App;

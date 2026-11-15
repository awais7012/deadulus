import React, { useState } from 'react';
import { stats, products, months } from './data.js';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [search, setSearch] = useState('');

  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const handleSort = (key) => {
    setProducts(prevProducts => {
      const sortedProducts = [...prevProducts];
      sortedProducts.sort((a, b) => {
        if (a[key] < b[key]) return -1;
        if (a[key] > b[key]) return 1;
        return 0;
      });
      return sortedProducts;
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
            <Stat label="Refund Rate" value={`${stats.refundRate}%`} />
          </div>
        )}
        {activeTab === 'Products' && (
          <div className="products">
            <input type="text" placeholder="Search products" value={search} onChange={e => setSearch(e.target.value)} />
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
          <div className="orders">
            <div className="chart">
              {months.map((month, index) => (
                <div key={index} className="bar" style={{ height: `${Math.random() * 100}px` }}>
                  {month}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const Stat = ({ label, value }) => (
  <div className="stat">
    <h2>{label}</h2>
    <p>{value}</p>
  </div>
);

export default App;

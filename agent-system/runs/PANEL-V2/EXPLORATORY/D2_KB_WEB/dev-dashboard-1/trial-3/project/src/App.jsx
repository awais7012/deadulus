import React, { useState, useMemo } from 'react';
import { products, stats, chartData } from './data';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState(1);

  const filteredProducts = useMemo(() => {
    return products.filter(product =>
      product.name.toLowerCase().includes(query.toLowerCase())
    );
  }, [query]);

  const sortedProducts = useMemo(() => {
    return filteredProducts.sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return -sortDir;
      if (a[sortKey] > b[sortKey]) return sortDir;
      return 0;
    });
  }, [filteredProducts, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(prevDir => -prevDir);
    } else {
      setSortKey(key);
      setSortDir(1);
    }
  };

  return (
    <div className="container">
      <nav>
        <h1>Coffee Shop Analytics</h1>
        <ul>
          <li><a href="#" onClick={() => setActiveTab('Overview')}>Overview</a></li>
          <li><a href="#" onClick={() => setActiveTab('Products')}>Products</a></li>
          <li><a href="#" onClick={() => setActiveTab('Orders')}>Orders</a></li>
        </ul>
      </nav>

      {activeTab === 'Overview' && (
        <div className="stats">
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
        </div>
      )}

      {activeTab === 'Products' && (
        <div>
          <input
            type="text"
            placeholder="Search products..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className="table-wrap">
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
                  sortedProducts.map(product => (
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
        </div>
      )}

      {activeTab === 'Orders' && (
        <div className="chart-wrap">
          <div className="chart">
            {chartData.map((data, index) => (
              <div key={index} style={{ width: `${data.value / 1000 * 100}%` }}></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

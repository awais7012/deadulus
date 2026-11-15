import React, { useState, useMemo } from 'react';
import { items } from './data';

const Dashboard = () => {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState(1);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(6);

  const visible = useMemo(() => {
    const matched = items.filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
    const sorted = sortBy(matched, sortKey, sortDir);
    return sorted.slice((page - 1) * size, page * size);
  }, [items, query, sortKey, sortDir, page, size]);

  const matchesQuery = (item, query, fields) => {
    return fields.some(field => item[field] && item[field].toLowerCase().includes(query.toLowerCase()));
  };

  const sortBy = (array, key, dir) => {
    return array.slice().sort((a, b) => {
      if (a[key] < b[key]) return -dir;
      if (a[key] > b[key]) return dir;
      return 0;
    });
  };

  return (
    <div className="container">
      <nav>
        <div>Shop Name</div>
        <ul>
          <li><a href="#overview">Overview</a></li>
          <li><a href="#products">Products</a></li>
          <li><a href="#orders">Orders</a></li>
        </ul>
      </nav>

      <section id="overview">
        <div className="stat-card">
          <h3>Revenue</h3>
          <p>$12,000</p>
        </div>
        <div className="stat-card">
          <h3>Orders</h3>
          <p>500</p>
        </div>
        <div className="stat-card">
          <h3>Customers</h3>
          <p>200</p>
        </div>
        <div className="stat-card">
          <h3>Refund rate</h3>
          <p>2%</p>
        </div>
      </section>

      <section id="products">
        <div className="table-wrap">
          <input type="text" placeholder="Search products" value={query} onChange={e => setQuery(e.target.value)} />
          <table>
            <thead>
              <tr>
                <th onClick={() => setSortKey('name')}>Name</th>
                <th onClick={() => setSortKey('category')}>Category</th>
                <th onClick={() => setSortKey('price')}>Price</th>
                <th onClick={() => setSortKey('stock')}>Stock</th>
              </tr>
            </thead>
            <tbody>
              {visible.length ? visible.map(item => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.category}</td>
                  <td>${item.price.toFixed(2)}</td>
                  <td>{item.stock}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="4">No products match</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section id="orders">
        <div className="chart-wrap">
          <div className="chart">
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
            <div style={{ width: '100px', height: '20px', backgroundColor: '#4F46E5' }}></div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;

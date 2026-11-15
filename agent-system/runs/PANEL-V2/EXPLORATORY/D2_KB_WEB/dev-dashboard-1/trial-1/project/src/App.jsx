import React, { useState, useMemo } from 'react';
import { items } from './data';

const App = () => {
  const [nav, setNav] = useState('Overview');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState(1);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(6);

  const filtered = useMemo(() => {
    return items.filter(item => item.name.toLowerCase().includes(query.toLowerCase()));
  }, [items, query]);

  const sorted = useMemo(() => {
    return filtered.sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return -sortDir;
      if (a[sortKey] > b[sortKey]) return sortDir;
      return 0;
    });
  }, [filtered, sortKey, sortDir]);

  const visible = useMemo(() => {
    return sorted.slice((page - 1) * size, page * size);
  }, [sorted, page, size]);

  const stats = {
    Revenue: '$10,000',
    Orders: '500',
    Customers: '200',
    'Refund rate': '2%',
  };

  const chartData = [
    { label: 'Jan', value: 1000 },
    { label: 'Feb', value: 1200 },
    { label: 'Mar', value: 1100 },
    { label: 'Apr', value: 1300 },
    { label: 'May', value: 1400 },
    { label: 'Jun', value: 1500 },
  ];

  return (
    <div className="container">
      <nav>
        <a href="#" onClick={() => setNav('Overview')} className={nav === 'Overview' ? 'active' : ''}>Overview</a>
        <a href="#" onClick={() => setNav('Products')} className={nav === 'Products' ? 'active' : ''}>Products</a>
        <a href="#" onClick={() => setNav('Orders')} className={nav === 'Orders' ? 'active' : ''}>Orders</a>
      </nav>

      {nav === 'Overview' && (
        <div>
          <div className="stat-card">
            <h2>Revenue</h2>
            <p>{stats.Revenue}</p>
          </div>
          <div className="stat-card">
            <h2>Orders</h2>
            <p>{stats.Orders}</p>
          </div>
          <div className="stat-card">
            <h2>Customers</h2>
            <p>{stats.Customers}</p>
          </div>
          <div className="stat-card">
            <h2>Refund rate</h2>
            <p>{stats['Refund rate']}</p>
          </div>

          <div className="chart-wrap">
            <div className="chart">
              {chartData.map((data, index) => (
                <div key={index} style={{ width: `${data.value / 10}%`, backgroundColor: index % 2 ? '#D97706' : '#8B5A2B' }}></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {nav === 'Products' && (
        <div>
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
              {visible.length ? (
                visible.map(item => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.category}</td>
                    <td>${item.price.toFixed(2)}</td>
                    <td>{item.stock}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="no-match">No products match</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {nav === 'Orders' && (
        <div>
          <h2>Orders</h2>
          <p>No orders to display</p>
        </div>
      )}
    </div>
  );
};

export default App;

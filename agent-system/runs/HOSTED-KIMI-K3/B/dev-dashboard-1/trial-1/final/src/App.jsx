import { useState } from 'react';
import './App.css';

const monthlyData = [
  { month: 'Jun', revenue: 4200 },
  { month: 'Jul', revenue: 5100 },
  { month: 'Aug', revenue: 4800 },
  { month: 'Sep', revenue: 6200 },
  { month: 'Oct', revenue: 5900 },
  { month: 'Nov', revenue: 7400 },
];

const initialProducts = [
  { id: 1, name: 'Espresso', category: 'Hot Drinks', price: 3.5, stock: 120 },
  { id: 2, name: 'Cappuccino', category: 'Hot Drinks', price: 4.5, stock: 85 },
  { id: 3, name: 'Iced Latte', category: 'Cold Drinks', price: 5.0, stock: 64 },
  { id: 4, name: 'Cold Brew', category: 'Cold Drinks', price: 4.75, stock: 42 },
  { id: 5, name: 'Blueberry Muffin', category: 'Pastries', price: 3.25, stock: 28 },
  { id: 6, name: 'Croissant', category: 'Pastries', price: 2.95, stock: 0 },
];

const stats = [
  { label: 'Revenue', value: '$33,600' },
  { label: 'Orders', value: '1,284' },
  { label: 'Customers', value: '862' },
  { label: 'Refund rate', value: '1.8%' },
];

function App() {
  const [products] = useState(initialProducts);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const handleSort = (key) => {
    setSortConfig((current) => {
      if (current.key === key) {
        return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (!sortConfig.key) return 0;
    const aValue = a[sortConfig.key];
    const bValue = b[sortConfig.key];
    
    if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const maxRevenue = Math.max(...monthlyData.map((d) => d.revenue));

  return (
    <div className="app">
      <header className="header">
        <h1 className="shop-name">The Daily Grind</h1>
        <nav className="nav">
          <a href="#overview" className="nav-link active">Overview</a>
          <a href="#products" className="nav-link">Products</a>
          <a href="#orders" className="nav-link">Orders</a>
        </nav>
      </header>

      <main className="main">
        <section id="overview" className="section">
          <h2 className="section-title">Overview</h2>
          <div className="stats-grid">
            {stats.map((stat) => (
              <div key={stat.label} className="stat-card">
                <span className="stat-label">{stat.label}</span>
                <span className="stat-value">{stat.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="section">
          <h2 className="section-title">Revenue (Last 6 Months)</h2>
          <div className="chart-container">
            {monthlyData.map((data) => (
              <div key={data.month} className="chart-bar-wrapper">
                <div className="chart-bar-container">
                  <div
                    className="chart-bar"
                    style={{ height: `${(data.revenue / maxRevenue) * 100}%` }}
                    title={`$${data.revenue.toLocaleString()}`}
                  />
                </div>
                <span className="chart-label">{data.month}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="products" className="section">
          <div className="table-header">
            <h2 className="section-title">Products</h2>
            <input
              type="text"
              placeholder="Search products..."
              className="search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="table-container">
            <table className="products-table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('name')} className="sortable">
                    Name {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('category')} className="sortable">
                    Category {sortConfig.key === 'category' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('price')} className="sortable">
                    Price {sortConfig.key === 'price' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('stock')} className="sortable">
                    Stock {sortConfig.key === 'stock' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedProducts.length > 0 ? (
                  sortedProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                      <td>${product.price.toFixed(2)}</td>
                      <td className={product.stock === 0 ? 'out-of-stock' : ''}>
                        {product.stock}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="no-results">
                      No products match
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;

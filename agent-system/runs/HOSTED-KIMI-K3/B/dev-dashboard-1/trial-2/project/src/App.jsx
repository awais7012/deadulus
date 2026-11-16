import { useState, useMemo } from 'react';
import './App.css';

const MONTHLY_DATA = [
  { month: 'Jan', revenue: 4200 },
  { month: 'Feb', revenue: 3800 },
  { month: 'Mar', revenue: 5100 },
  { month: 'Apr', revenue: 4700 },
  { month: 'May', revenue: 6200 },
  { month: 'Jun', revenue: 5800 },
];

const PRODUCTS = [
  { id: 1, name: 'Espresso', category: 'Coffee', price: 3.50, stock: 120 },
  { id: 2, name: 'Cappuccino', category: 'Coffee', price: 4.50, stock: 85 },
  { id: 3, name: 'Cold Brew', category: 'Coffee', price: 4.00, stock: 0 },
  { id: 4, name: 'Blueberry Muffin', category: 'Pastry', price: 3.25, stock: 42 },
  { id: 5, name: 'Croissant', category: 'Pastry', price: 2.75, stock: 38 },
  { id: 6, name: 'Matcha Latte', category: 'Tea', price: 5.00, stock: 64 },
];

function App() {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const handleSort = (key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const filteredAndSortedProducts = useMemo(() => {
    let result = [...PRODUCTS];

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      result = result.filter((product) =>
        product.name.toLowerCase().includes(lowerSearch)
      );
    }

    if (sortConfig.key) {
      result.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [searchTerm, sortConfig]);

  const maxRevenue = Math.max(...MONTHLY_DATA.map((d) => d.revenue));

  return (
    <div className="app">
      <header className="header">
        <h1 className="shop-name">Brew & Bean</h1>
        <nav className="nav">
          <a href="#overview" className="nav-link active">Overview</a>
          <a href="#products" className="nav-link">Products</a>
          <a href="#orders" className="nav-link">Orders</a>
        </nav>
      </header>

      <main className="main-content">
        <section id="overview" className="stats-section">
          <div className="stat-card">
            <h3 className="stat-label">Revenue</h3>
            <p className="stat-value">$12,450</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-label">Orders</h3>
            <p className="stat-value">1,247</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-label">Customers</h3>
            <p className="stat-value">892</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-label">Refund rate</h3>
            <p className="stat-value">2.4%</p>
          </div>
        </section>

        <section className="chart-section">
          <h2 className="section-title">Revenue (Last 6 Months)</h2>
          <div className="chart-container">
            {MONTHLY_DATA.map((data) => (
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

        <section id="products" className="table-section">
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
                {filteredAndSortedProducts.length > 0 ? (
                  filteredAndSortedProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                      <td>${product.price.toFixed(2)}</td>
                      <td>{product.stock}</td>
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

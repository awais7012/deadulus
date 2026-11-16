import { useState } from 'react';
import { stats, monthlyRevenue, products } from './data.js';

function Header({ page, setPage }) {
  const [open, setOpen] = useState(false);
  const items = ['Overview', 'Products', 'Orders'];
  return (
    <header className="site-header">
      <div className="container header-inner">
        <span className="brand">☕ Bean &amp; Brew</span>
        <button
          className="menu-btn"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          ☰
        </button>
        <nav className={open ? 'nav nav-open' : 'nav'}>
          {items.map((item) => (
            <button
              key={item}
              className={page === item ? 'nav-link active' : 'nav-link'}
              onClick={() => {
                setPage(item);
                setOpen(false);
              }}
            >
              {item}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

function StatCards() {
  return (
    <section className="stats-grid" aria-label="Key statistics">
      {stats.map((s) => (
        <article className="card stat-card" key={s.label}>
          <span className="stat-icon" aria-hidden="true">{s.icon}</span>
          <p className="stat-label">{s.label}</p>
          <p className="stat-value">{s.value}</p>
        </article>
      ))}
    </section>
  );
}

function BarChart() {
  const max = Math.max(...monthlyRevenue.map((m) => m.value));
  return (
    <section className="card chart-card" aria-label="Revenue last 6 months">
      <h2>Revenue — last 6 months</h2>
      <div className="chart">
        {monthlyRevenue.map((m) => (
          <div className="chart-col" key={m.month}>
            <span className="chart-value">
              €{(m.value / 1000).toFixed(1)}k
            </span>
            <div
              className="chart-bar"
              style={{ height: `${Math.round((m.value / max) * 100)}%` }}
              role="img"
              aria-label={`${m.month}: €${m.value}`}
            />
            <span className="chart-label">{m.month}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductTable() {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState(1);

  const handleSort = (key) => {
    if (key === sortKey) {
      setSortDir((d) => -d);
    } else {
      setSortKey(key);
      setSortDir(1);
    }
  };

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (typeof av === 'number') return (av - bv) * sortDir;
    return String(av).localeCompare(String(bv)) * sortDir;
  });

  const arrow = (key) =>
    sortKey === key ? (sortDir === 1 ? ' ▲' : ' ▼') : '';

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'category', label: 'Category' },
    { key: 'price', label: 'Price' },
    { key: 'stock', label: 'Stock' },
  ];

  return (
    <section className="card table-card" aria-label="Products">
      <div className="table-head">
        <h2>Products</h2>
        <div className="search-field">
          <label htmlFor="product-search">Search by name</label>
          <input
            id="product-search"
            type="search"
            placeholder="e.g. Latte"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>
                  <button className="th-btn" onClick={() => handleSort(c.key)}>
                    {c.label}
                    <span aria-hidden="true">{arrow(c.key)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={4} className="empty-cell">
                  No products match
                </td>
              </tr>
            ) : (
              sorted.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.category}</td>
                  <td className="num">€{p.price.toFixed(2)}</td>
                  <td className="num">{p.stock}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function OrdersList() {
  const orders = [
    { id: 'ORD-1042', customer: 'Marta Silva', total: 12.4, status: 'Completed' },
    { id: 'ORD-1041', customer: 'Jonas Weber', total: 7.8, status: 'Completed' },
    { id: 'ORD-1040', customer: 'Aisha Khan', total: 15.2, status: 'Refunded' },
    { id: 'ORD-1039', customer: 'Pedro Alves', total: 4.5, status: 'Completed' },
    { id: 'ORD-1038', customer: 'Lena Fischer', total: 9.6, status: 'In progress' },
  ];
  return (
    <section className="card table-card" aria-label="Recent orders">
      <h2>Recent orders</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.customer}</td>
                <td className="num">€{o.total.toFixed(2)}</td>
                <td>{o.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function App() {
  const [page, setPage] = useState('Overview');
  return (
    <>
      <Header page={page} setPage={setPage} />
      <main className="container main">
        {page === 'Overview' && (
          <>
            <h1>Overview</h1>
            <p className="lede">
              How Bean &amp; Brew is doing this season, at a glance.
            </p>
            <StatCards />
            <BarChart />
            <ProductTable />
          </>
        )}
        {page === 'Products' && (
          <>
            <h1>Products</h1>
            <p className="lede">Browse, search and sort the menu items.</p>
            <ProductTable />
          </>
        )}
        {page === 'Orders' && (
          <>
            <h1>Orders</h1>
            <p className="lede">The latest orders placed at the counter.</p>
            <OrdersList />
          </>
        )}
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>Bean &amp; Brew — 14 Roastery Lane, Porto · Open daily 7:30–18:00</p>
        </div>
      </footer>
    </>
  );
}

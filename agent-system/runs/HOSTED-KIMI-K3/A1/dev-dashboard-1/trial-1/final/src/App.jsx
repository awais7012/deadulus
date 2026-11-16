import { useMemo, useState } from 'react';
import { stats, monthlyRevenue, products, orders, formatMoney } from './data.js';

const NAV_ITEMS = ['Overview', 'Products', 'Orders'];

function Header({ page, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (item) => {
    onNavigate(item);
    setMenuOpen(false);
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            go('Overview');
          }}
        >
          <span className="brand-mark" aria-hidden="true">☕</span>
          <span>Copper Cup Analytics</span>
        </a>

        <button
          type="button"
          className="menu-button"
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
        </button>

        <nav id="main-nav" className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <button
              key={item}
              type="button"
              className={`nav-link ${page === item ? 'is-active' : ''}`}
              aria-current={page === item ? 'page' : undefined}
              onClick={() => go(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

function StatCard({ stat }) {
  let display;
  if (stat.format === 'currency') {
    display = `$${(stat.value || 0).toLocaleString('en-US')}`;
  } else if (stat.format === 'percent') {
    display = `${(stat.value || 0).toFixed(1)}%`;
  } else {
    display = (stat.value || 0).toLocaleString('en-US');
  }

  return (
    <article className="card stat-card">
      <p className="stat-label">{stat.label}</p>
      <p className="stat-value">{display}</p>
      <p className="stat-delta">{stat.delta}</p>
    </article>
  );
}

function BarChart({ data }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <section className="card chart-card" aria-labelledby="chart-title">
      <div className="section-head">
        <h2 id="chart-title">Revenue, last 6 months</h2>
        <p className="muted">Monthly gross sales in US dollars.</p>
      </div>
      <div className="chart" role="img" aria-label="Bar chart of monthly revenue from March to August, rising from $31,200 to $48,230">
        {data.map((d) => {
          const height = Math.max(4, Math.round((d.revenue / max) * 100));
          return (
            <div className="chart-col" key={d.month}>
              <span className="chart-value">${Math.round(d.revenue / 1000)}k</span>
              <div className="chart-track">
                <div
                  className="chart-bar"
                  style={{ height: `${height}%` }}
                  title={`${d.month}: ${formatMoney(d.revenue)}`}
                />
              </div>
              <span className="chart-month">{d.month}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SortHeader({ label, column, sort, onSort, align }) {
  const active = sort.key === column;
  const arrow = active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕';

  return (
    <th scope="col" className={align === 'right' ? 'col-right' : ''} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        className={`sort-button ${active ? 'is-active' : ''}`}
        onClick={() => onSort(column)}
        aria-label={`Sort by ${label}${active ? (sort.dir === 'asc' ? ', currently ascending' : ', currently descending') : ''}`}
      >
        <span>{label}</span>
        <span className="sort-arrow" aria-hidden="true">{arrow}</span>
      </button>
    </th>
  );
}

function ProductsTable({ compact = false }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
    );
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? products.filter((p) => p.name.toLowerCase().includes(q))
      : [...products];

    const dir = sort.dir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return String(av).localeCompare(String(bv)) * dir;
    });
    return filtered;
  }, [query, sort]);

  return (
    <section className="card table-card" aria-labelledby="products-title">
      <div className="section-head table-head">
        <div>
          <h2 id="products-title">Products</h2>
          <p className="muted">Click a column header to sort. Click again to reverse.</p>
        </div>
        <div className="search-field">
          <label htmlFor="product-search">Search products</label>
          <input
            id="product-search"
            type="search"
            placeholder="Filter by name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <SortHeader label="Name" column="name" sort={sort} onSort={handleSort} />
              <SortHeader label="Category" column="category" sort={sort} onSort={handleSort} />
              <SortHeader label="Price" column="price" sort={sort} onSort={handleSort} align="right" />
              <SortHeader label="Stock" column="stock" sort={sort} onSort={handleSort} align="right" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="empty-cell">
                  No products match “{query.trim()}”. Try a different search.
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}>
                  <td className="cell-name">{p.name}</td>
                  <td>{p.category}</td>
                  <td className="col-right num">{formatMoney(p.price)}</td>
                  <td className="col-right num">
                    {p.stock === 0 ? <span className="badge-out">Out of stock</span> : p.stock}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {!compact && (
        <p className="table-note muted">
          Showing {rows.length} of {products.length} products.
        </p>
      )}
    </section>
  );
}

function OverviewPage() {
  return (
    <>
      <section className="page-intro">
        <h1>Overview</h1>
        <p className="muted">How the shop is doing this month, at a glance.</p>
      </section>

      <section className="stats-grid" aria-label="Key statistics">
        {stats.map((s) => (
          <StatCard key={s.id} stat={s} />
        ))}
      </section>

      <BarChart data={monthlyRevenue} />
      <ProductsTable />
    </>
  );
}

function ProductsPage() {
  return (
    <>
      <section className="page-intro">
        <h1>Products</h1>
        <p className="muted">Full menu inventory with live sorting and search.</p>
      </section>
      <ProductsTable />
    </>
  );
}

function OrdersPage() {
  return (
    <>
      <section className="page-intro">
        <h1>Orders</h1>
        <p className="muted">Latest orders from the counter today.</p>
      </section>
      <section className="card table-card" aria-label="Recent orders">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Items</th>
                <th scope="col" className="col-right">Total</th>
                <th scope="col">Status</th>
                <th scope="col" className="col-right">Time</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="cell-name">{o.id}</td>
                  <td>{o.customer}</td>
                  <td>{o.items}</td>
                  <td className="col-right num">{formatMoney(o.total)}</td>
                  <td>
                    <span className={`status status-${o.status.toLowerCase()}`}>{o.status}</span>
                  </td>
                  <td className="col-right num">{o.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default function App() {
  const [page, setPage] = useState('Overview');

  return (
    <div className="app">
      <Header page={page} onNavigate={setPage} />
      <main className="container main-content">
        {page === 'Overview' && <OverviewPage />}
        {page === 'Products' && <ProductsPage />}
        {page === 'Orders' && <OrdersPage />}
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <p>Copper Cup Analytics · Demo dashboard, data stored in the page.</p>
          <p className="muted">Roasted daily, measured hourly.</p>
        </div>
      </footer>
    </div>
  );
}

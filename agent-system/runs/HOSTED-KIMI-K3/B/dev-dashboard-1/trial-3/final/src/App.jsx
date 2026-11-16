import { useMemo, useState } from "react";
import "./App.css";

const NAV_ITEMS = ["Overview", "Products", "Orders"];

const STATS = [
  { label: "Revenue", value: "$24,380" },
  { label: "Orders", value: "1,842" },
  { label: "Customers", value: "1,120" },
  { label: "Refund rate", value: "1.8%" },
];

const MONTHLY_REVENUE = [
  { month: "Mar", value: 3200 },
  { month: "Apr", value: 4100 },
  { month: "May", value: 3800 },
  { month: "Jun", value: 4600 },
  { month: "Jul", value: 5200 },
  { month: "Aug", value: 4900 },
];

const PRODUCTS = [
  { id: 1, name: "Espresso", category: "Drinks", price: 3.2, stock: 120 },
  { id: 2, name: "Cappuccino", category: "Drinks", price: 4.5, stock: 85 },
  { id: 3, name: "Cold Brew", category: "Drinks", price: 4.8, stock: 60 },
  { id: 4, name: "Blueberry Muffin", category: "Bakery", price: 3.6, stock: 42 },
  { id: 5, name: "Croissant", category: "Bakery", price: 3.1, stock: 0 },
  { id: 6, name: "House Blend Beans 1kg", category: "Retail", price: 18.0, stock: 25 },
];

const COLUMNS = [
  { key: "name", label: "Name", sortable: true },
  { key: "category", label: "Category", sortable: true },
  { key: "price", label: "Price", sortable: true },
  { key: "stock", label: "Stock", sortable: true },
];

function formatPrice(value) {
  return `$${value.toFixed(2)}`;
}

export default function App() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState("asc");

  const maxRevenue = useMemo(
    () => Math.max(...MONTHLY_REVENUE.map((m) => m.value)),
    []
  );

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? PRODUCTS.filter((p) => p.name.toLowerCase().includes(q))
      : [...PRODUCTS];

    filtered.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return filtered;
  }, [query, sortKey, sortDir]);

  function handleSort(key) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              ☕
            </span>
            <h1 className="brand-name">Bean &amp; Brew</h1>
          </div>
          <nav className="nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item}
                type="button"
                className={`nav-item${activeNav === item ? " active" : ""}`}
                onClick={() => setActiveNav(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="main">
        {activeNav === "Overview" && (
          <>
            <section className="stats" aria-label="Key statistics">
              {STATS.map((s) => (
                <article className="stat-card" key={s.label}>
                  <p className="stat-label">{s.label}</p>
                  <p className="stat-value">{s.value}</p>
                </article>
              ))}
            </section>

            <section className="panel" aria-label="Revenue chart">
              <h2 className="panel-title">Revenue — last 6 months</h2>
              <div className="chart">
                {MONTHLY_REVENUE.map((m) => (
                  <div className="chart-col" key={m.month}>
                    <span className="chart-value">
                      ${(m.value / 1000).toFixed(1)}k
                    </span>
                    <div
                      className="chart-bar"
                      style={{ height: `${(m.value / maxRevenue) * 100}%` }}
                      role="img"
                      aria-label={`${m.month}: $${m.value}`}
                    />
                    <span className="chart-month">{m.month}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {(activeNav === "Overview" || activeNav === "Products") && (
          <section className="panel" aria-label="Products">
            <div className="panel-head">
              <h2 className="panel-title">Products</h2>
              <input
                type="search"
                className="search"
                placeholder="Search by name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search products by name"
              />
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {COLUMNS.map((col) => (
                      <th key={col.key} scope="col">
                        <button
                          type="button"
                          className={`th-btn${sortKey === col.key ? " sorted" : ""}`}
                          onClick={() => handleSort(col.key)}
                          aria-label={`Sort by ${col.label}`}
                        >
                          {col.label}
                          <span className="sort-arrow" aria-hidden="true">
                            {sortKey === col.key
                              ? sortDir === "asc"
                                ? " ▲"
                                : " ▼"
                              : ""}
                          </span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleProducts.length === 0 ? (
                    <tr>
                      <td className="empty" colSpan={COLUMNS.length}>
                        No products match
                      </td>
                    </tr>
                  ) : (
                    visibleProducts.map((p) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        <td>{p.category}</td>
                        <td>{formatPrice(p.price)}</td>
                        <td>
                          {p.stock === 0 ? (
                            <span className="badge out">Out of stock</span>
                          ) : (
                            p.stock
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeNav === "Orders" && (
          <section className="panel" aria-label="Orders">
            <h2 className="panel-title">Orders</h2>
            <p className="placeholder">
              Order management is coming soon. Check the Overview tab for
              today&apos;s numbers.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

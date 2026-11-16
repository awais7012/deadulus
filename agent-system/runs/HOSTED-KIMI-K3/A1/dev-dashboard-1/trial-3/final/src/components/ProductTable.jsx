import { useMemo, useState } from 'react';
import { products } from '../data';

const money = (n) => `$${(n || 0).toFixed(2)}`;

export default function ProductTable() {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const handleSort = (key) => {
    if (key === sortKey) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? products.filter((p) => p.name.toLowerCase().includes(q))
      : [...products];

    filtered.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      let cmp;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [query, sortKey, sortDir]);

  const arrow = (key) =>
    sortKey === key ? (
      <span className="sort-arrow" aria-hidden="true">
        {sortDir === 'asc' ? '▲' : '▼'}
      </span>
    ) : null;

  const ariaSort = (key) =>
    sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div>
          <label className="search-label" htmlFor="product-search">
            Search products
          </label>
          <input
            id="product-search"
            type="search"
            className="search-input"
            placeholder="Filter by name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="muted">
          {rows.length} of {products.length} products
        </span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th aria-sort={ariaSort('name')}>
                <button type="button" className="th-btn" onClick={() => handleSort('name')}>
                  Name {arrow('name')}
                </button>
              </th>
              <th aria-sort={ariaSort('category')}>
                <button type="button" className="th-btn" onClick={() => handleSort('category')}>
                  Category {arrow('category')}
                </button>
              </th>
              <th aria-sort={ariaSort('price')}>
                <button type="button" className="th-btn" onClick={() => handleSort('price')}>
                  Price {arrow('price')}
                </button>
              </th>
              <th aria-sort={ariaSort('stock')}>
                <button type="button" className="th-btn" onClick={() => handleSort('stock')}>
                  Stock {arrow('stock')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="empty-row">
                <td colSpan="4">No products match</td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.category}</td>
                  <td className="num">{money(p.price)}</td>
                  <td className="num">
                    {p.stock === 0 ? (
                      <span className="badge low">Out of stock</span>
                    ) : p.stock <= 15 ? (
                      <span className="badge low">{p.stock} left</span>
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
    </div>
  );
}

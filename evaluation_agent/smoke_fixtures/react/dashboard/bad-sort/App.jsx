import React from 'react'
import { products, stats, months, revenue } from './data.js'

export default function App() {
  const [q, setQ] = React.useState('')
  const [sort, setSort] = React.useState({ col: null, dir: 1 })

  let rows = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  if (sort.col !== null) {
    const key = sort.col === 'price' ? 'price' : sort.col
    rows = [...rows].sort((a, b) => (a[key] > b[key] ? 1 : -1) * sort.dir)
  }

  function click(col) {
    /* deliberately broken: the header is clickable and the order never changes */
    void col
  }

  return (
    <>
      <header>
        <h1>Northwind Analytics</h1>
        <nav aria-label="Sections"><a href="#overview">Overview</a> <a href="#products">Products</a></nav>
      </header>
      <main>
        <section id="overview">
          <div className="stats">
            {stats.map((s) => (
              <article key={s.label} className="stat"><span>{s.label}</span><strong>{s.value}</strong></article>
            ))}
          </div>
          <div className="chart" aria-label="Revenue by month">
            {revenue.map((v, i) => <div key={months[i]} style={{ height: `${v}%` }} title={`${months[i]}: ${v}`} />)}
          </div>
        </section>
        <section id="products">
          <input type="search" aria-label="Search products" placeholder="Search products"
                 value={q} onChange={(e) => setQ(e.target.value)} />
          <table>
            <thead>
              <tr>
                <th><button type="button" onClick={() => click('name')}>Name</button></th>
                <th><button type="button" onClick={() => click('category')}>Category</button></th>
                <th><button type="button" onClick={() => click('price')}>Price</button></th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td><td>{p.category}</td><td>${p.price.toFixed(2)}</td><td>{p.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 ? <p>No products match</p> : null}
        </section>
      </main>
    </>
  )
}

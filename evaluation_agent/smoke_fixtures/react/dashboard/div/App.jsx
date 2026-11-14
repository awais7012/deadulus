import React from 'react'
import { products, stats, months, revenue } from './data.js'

export default function App() {
  const [q, setQ] = React.useState('')
  const [sort, setSort] = React.useState({ col: null, dir: 1 })

  let rows = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  if (sort.col !== null) {
    rows = [...rows].sort((a, b) => (a[sort.col] > b[sort.col] ? 1 : -1) * sort.dir)
  }
  const click = (col) => setSort((s) => (s.col === col ? { col, dir: -s.dir } : { col, dir: 1 }))

  return (
    <div>
      <div className="bar"><div className="brand">Northwind Analytics</div></div>
      <div className="body">
        <div className="stats">
          {stats.map((s) => (
            <div key={s.label} className="stat"><div>{s.label}</div><div className="big">{s.value}</div></div>
          ))}
        </div>
        <div className="chart" aria-label="Revenue by month">
          {revenue.map((v, i) => <div key={months[i]} style={{ height: `${v}%` }} />)}
        </div>
        <div>
          <input type="search" aria-label="Search products" placeholder="Search products"
                 value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="thead">
          {['name', 'category', 'price'].map((c) => (
            <div key={c} role="button" tabIndex={0} className="th" onClick={() => click(c)}
                 onKeyDown={(e) => e.key === 'Enter' && click(c)}>{c}</div>
          ))}
          <div className="th">stock</div>
        </div>
        <div className="tbody">
          {rows.map((p) => (
            <div className="tr" key={p.id}>
              <div>{p.name}</div><div>{p.category}</div><div>${p.price.toFixed(2)}</div><div>{p.stock}</div>
            </div>
          ))}
        </div>
        {rows.length === 0 ? <div>No products match</div> : null}
      </div>
    </div>
  )
}

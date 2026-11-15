import React from 'react'
import { products, stats, months, revenue } from './data.js'
import { Container, Section, Stack, Grid } from '@/components/ui/layout.jsx'
import { StatCard } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { SearchInput } from '@/components/ui/forms.jsx'

export default function App() {
  const [q, setQ] = React.useState('')
  const [sort, setSort] = React.useState({ col: null, dir: 1 })

  let rows = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  if (sort.col !== null) {
    const key = sort.col
    rows = [...rows].sort((a, b) => (a[key] > b[key] ? 1 : -1) * sort.dir)
  }

  function click(col) {
    setSort((s) => (s.col === col ? { col, dir: -s.dir } : { col, dir: 1 }))
  }

  return (
    <Container>
      <header>
        <h1>Northwind Analytics</h1>
        <nav aria-label="Sections"><a href="#overview">Overview</a> <a href="#products">Products</a></nav>
      </header>
      <main>
        <Section id="overview" title="Overview">
          <Grid min={14}>
            {stats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} />)}
          </Grid>
          {/* Inline sizing on purpose: in this environment the app's own stylesheet is not imported by
              the entry, so a fixture must not depend on it to lay out the chart. */}
          <div className="chart" aria-label="Revenue by month"
               style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120 }}>
            {revenue.map((v, i) => (
              <div key={months[i]} style={{ flex: 1, height: `${v}%`, background: 'var(--accent, #4b5563)' }}
                   title={`${months[i]}: ${v}`} />
            ))}
          </div>
        </Section>
        <Section id="products" title="Products">
          <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" label="Search products" />
          <table>
            <thead>
              <tr>
                <th><Button variant="ghost" onClick={() => click('name')}>Name</Button></th>
                <th><Button variant="ghost" onClick={() => click('category')}>Category</Button></th>
                <th><Button variant="ghost" onClick={() => click('price')}>Price</Button></th>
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
        </Section>
      </main>
      <footer><p>Northwind — sample data</p></footer>
    </Container>
  )
}

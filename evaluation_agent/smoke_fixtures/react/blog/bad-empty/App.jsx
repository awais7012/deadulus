import React from 'react'
import { posts } from './data.js'

export default function App() {
  const [cat, setCat] = React.useState('All')
  const [q, setQ] = React.useState('')
  const [open, setOpen] = React.useState(null)

  const visible = posts.filter((p) =>
    (cat === 'All' || p.category === cat) && p.title.toLowerCase().includes(q.toLowerCase()))

  if (open) {
    return (
      <>
        <header><h1>Field Notes</h1></header>
        <main>
          <article>
            <button type="button" onClick={() => setOpen(null)}>Back to all posts</button>
            <h2>{open.title}</h2>
            <p>{open.date} · {open.author}</p>
            <p>{open.body}</p>
          </article>
        </main>
      </>
    )
  }

  return (
    <>
      <header><h1>Field Notes</h1><span>Posts: {visible.length}</span></header>
      <main>
        <div role="group" aria-label="Categories">
          {['All', 'Engineering', 'Design', 'Research'].map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <input type="search" aria-label="Search posts" placeholder="Search posts"
               value={q} onChange={(e) => setQ(e.target.value)} />
        <section>
          {visible.map((p) => (
            <article key={p.id} className="card">
              <span>{p.category}</span>
              <h2>{p.title}</h2>
              <p>{p.date} · {p.author}</p>
              <p>{p.excerpt}</p>
              <button type="button" onClick={() => setOpen(p)}>Read post</button>
            </article>
          ))}
        </section>
        {/* deliberately broken: nothing explains an empty result */}
      </main>
    </>
  )
}

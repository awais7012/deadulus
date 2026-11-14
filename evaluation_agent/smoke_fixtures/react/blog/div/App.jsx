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
      <div>
        <div className="bar"><div className="brand">Field Notes</div></div>
        <div className="body">
          <div role="button" tabIndex={0} className="btn" onClick={() => setOpen(null)}
               onKeyDown={(e) => e.key === 'Enter' && setOpen(null)}>Back to all posts</div>
          <div className="post">
            <h2>{open.title}</h2>
            <div className="muted">{open.date} · {open.author}</div>
            <div>{open.body}</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="bar"><div className="brand">Field Notes</div><div>Posts: {visible.length}</div></div>
      <div className="body">
        <div className="cats">
          {['All', 'Engineering', 'Design', 'Research'].map((c) => (
            <div key={c} role="button" tabIndex={0} className="chip" aria-pressed={cat === c}
                 onClick={() => setCat(c)} onKeyDown={(e) => e.key === 'Enter' && setCat(c)}>{c}</div>
          ))}
        </div>
        <div>
          <input type="search" aria-label="Search posts" placeholder="Search posts"
                 value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="cards">
          {visible.map((p) => (
            <div className="card" key={p.id}>
              <div className="muted">{p.category}</div>
              <h2>{p.title}</h2>
              <div className="muted">{p.date} · {p.author}</div>
              <div>{p.excerpt}</div>
              <div role="button" tabIndex={0} className="btn small" onClick={() => setOpen(p)}
                   onKeyDown={(e) => e.key === 'Enter' && setOpen(p)}>Read post</div>
            </div>
          ))}
        </div>
        {visible.length === 0 ? <div>No posts match</div> : null}
      </div>
    </div>
  )
}

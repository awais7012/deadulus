import React from 'react'
import { posts } from './data.js'
import { Container, Section, Stack } from '@/components/ui/layout.jsx'
import { Card, Badge } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { SearchInput } from '@/components/ui/forms.jsx'

const CATEGORIES = ['All', 'Engineering', 'Design', 'Research']

export default function App() {
  const [cat, setCat] = React.useState('All')
  const [q, setQ] = React.useState('')
  const [open, setOpen] = React.useState(null)

  const visible = posts.filter((p) =>
    (cat === 'All' || p.category === cat) && p.title.toLowerCase().includes(q.toLowerCase()))

  if (open) {
    return (
      <Container>
        <header><h1>Field Notes</h1></header>
        <main>
          <Section>
            <Button variant="secondary" onClick={() => setOpen(null)}>Back to all posts</Button>
            <h2>{open.title}</h2>
            <p>{open.date} · {open.author}</p>
            <p>{open.body}</p>
          </Section>
        </main>
        <footer><p>Field Notes</p></footer>
      </Container>
    )
  }

  return (
    <Container>
      <header><h1>Field Notes</h1><span>Posts: {visible.length}</span></header>
      <main>
        <Section>
          <Stack gap={4}>
            <div role="group" aria-label="Categories">
              {CATEGORIES.map((c) => (
                <Button key={c} variant={cat === c ? 'primary' : 'outline'}
                        aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</Button>
              ))}
            </div>
            <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts" label="Search posts" />
            {visible.map((p) => (
              <Card key={p.id}>
                <Badge variant="neutral">{p.category}</Badge>
                <h3>{p.title}</h3>
                <p>{p.date} · {p.author}</p>
                <p>{p.excerpt}</p>
                <Button variant="ghost" onClick={() => setOpen(p)}>Read post</Button>
              </Card>
            ))}
            {visible.length === 0 ? <p>No posts match</p> : null}
          </Stack>
        </Section>
      </main>
      <footer><p>Field Notes</p></footer>
    </Container>
  )
}

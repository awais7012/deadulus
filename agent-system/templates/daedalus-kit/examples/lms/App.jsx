import { useState } from 'react'
import { Page, Header, Section, Grid, Card, Badge, Button, Input, Row, Empty, Notice, Footer, Art, Tabs, useCollection, useFilter } from './kit.jsx'
import { startCourses } from './data'

export default function App() {
  const courses = useCollection(startCourses)
  const [enrolled, setEnrolled] = useState([])
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('Student')
  const [form, setForm] = useState({ title: '', teacher: '', hours: '', seats: '' })

  const visible = useFilter(courses.items, query, ['title', 'teacher'])
  const mine = courses.items.filter((c) => enrolled.includes(c.id))

  const enroll = (c) => {
    if (c.seats <= 0 || enrolled.includes(c.id)) return
    setEnrolled((e) => [...e, c.id])
    courses.update(c.id, { seats: c.seats - 1 })
  }
  const unenroll = (c) => {
    setEnrolled((e) => e.filter((id) => id !== c.id))
    courses.update(c.id, { seats: c.seats + 1 })
  }
  const addCourse = (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.teacher.trim()) return
    courses.add({ title: form.title.trim(), teacher: form.teacher.trim(), hours: Number(form.hours) || 20, seats: Number(form.seats) || 10 })
    setForm({ title: '', teacher: '', hours: '', seats: '' })
  }
  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <Page theme="calm-indigo">
      <Header brand="CampusLearn" right={<Badge tone="success">Enrolled: {enrolled.length}</Badge>} />
      <Section title="Courses" subtitle="Find a course and enroll.">
        <div className="stack">
          <Row between>
            <Tabs items={['Student', 'Teacher']} value={mode} onChange={setMode} />
          </Row>
          {mode === 'Teacher' && (
            <Card>
              <h3>Add a course</h3>
              <form className="stack" onSubmit={addCourse}>
                <Grid min={160}>
                  <Input label="Title" value={form.title} onChange={setField('title')} />
                  <Input label="Teacher" value={form.teacher} onChange={setField('teacher')} />
                  <Input label="Hours" type="number" value={form.hours} onChange={setField('hours')} />
                  <Input label="Seats" type="number" value={form.seats} onChange={setField('seats')} />
                </Grid>
                <Button type="submit">Add course</Button>
              </form>
            </Card>
          )}
          <Input label="Search courses" placeholder="Search by title or teacher" value={query} onChange={(e) => setQuery(e.target.value)} />
          {visible.length === 0 ? (
            <Empty message="No courses match your search." />
          ) : (
            <Grid min={240}>
              {visible.map((c) => {
                const isIn = enrolled.includes(c.id)
                return (
                  <Card key={c.id} hover flush>
                    <Art emoji="📘" hue={(c.id * 53) % 360} ratio="16 / 7" label={c.title} />
                    <div className="card-body">
                      <h3>{c.title}</h3>
                      <p className="muted">{c.teacher} · {c.hours} hours</p>
                      <Badge tone={c.seats > 0 ? 'neutral' : 'danger'}>Seats left: {c.seats}</Badge>
                      {isIn ? (
                        <Row>
                          <Badge tone="success">Enrolled</Badge>
                          <Button variant="ghost" size="sm" onClick={() => unenroll(c)}>Unenroll</Button>
                        </Row>
                      ) : (
                        <Button disabled={c.seats <= 0} onClick={() => enroll(c)}>{c.seats <= 0 ? 'Full' : 'Enroll'}</Button>
                      )}
                    </div>
                  </Card>
                )
              })}
            </Grid>
          )}
        </div>
      </Section>
      <Section title="My courses">
        {mine.length === 0 ? (
          <Notice>You have not enrolled in any course yet.</Notice>
        ) : (
          <ul>
            {mine.map((c) => (
              <li key={c.id}>{c.title} ({c.teacher})</li>
            ))}
          </ul>
        )}
      </Section>
      <Footer>CampusLearn</Footer>
    </Page>
  )
}

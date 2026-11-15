import React from 'react'
import { initial } from './data.js'
import { Container, Section, Stack } from '@/components/ui/layout.jsx'
import { Card } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { Input, Select, SearchInput } from '@/components/ui/forms.jsx'
import { Alert } from '@/components/ui/feedback.jsx'

const SLOTS = ['09:00', '10:00', '11:00'].map((v) => ({ value: v, label: v }))
const SERVICES = ['Haircut', 'Shave', 'Colour'].map((v) => ({ value: v, label: v }))

export default function App() {
  const [rows, setRows] = React.useState(initial)
  const [name, setName] = React.useState('')
  const [date, setDate] = React.useState('2026-12-01')
  const [slot, setSlot] = React.useState('09:00')
  const [service, setService] = React.useState('Haircut')
  const [q, setQ] = React.useState('')
  const [error, setError] = React.useState('')

  const visible = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))

  function book() {
    if (!name.trim()) { setError('Please enter a name before booking.'); return }
    setError('')
    setRows((list) => [...list, { id: `b${Date.now()}`, name: name.trim(), date, slot, service }])
    setName('')
  }

  return (
    <Container>
      <header>
        <h1>Fade &amp; Co</h1>
        <span>Bookings: {rows.length}</span>
      </header>
      <main>
        <Section title="Book an appointment">
          <form onSubmit={(e) => { e.preventDefault(); book() }}>
            <Stack gap={3}>
              <Input id="name" label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input id="date" label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <Select id="slot" label="Time slot" options={SLOTS} value={slot} onChange={(e) => setSlot(e.target.value)} />
              <Select id="service" label="Service" options={SERVICES} value={service} onChange={(e) => setService(e.target.value)} />
              <Button type="submit" variant="primary">Book</Button>
            </Stack>
          </form>
          {error ? <Alert variant="destructive" title="Check the form">{error}</Alert> : null}
          <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bookings" label="Search bookings" />
        </Section>
        <Section title="Upcoming">
          <Stack gap={2}>
            {visible.map((r) => (
              <Card key={r.id}>
                <h3>{r.name}</h3>
                <p>{r.date} {r.slot} {r.service}</p>
                <Button variant="destructive" onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))}>
                  Cancel
                </Button>
              </Card>
            ))}
          </Stack>
          {rows.length === 0 ? <p>No bookings yet</p> : null}
        </Section>
      </main>
      <footer><p>Fade &amp; Co — open 9:00 to 17:00</p></footer>
    </Container>
  )
}

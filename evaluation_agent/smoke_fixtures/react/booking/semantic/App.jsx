import React from 'react'
import { initial } from './data.js'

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
    <>
      <header>
        <h1>Fade &amp; Co</h1>
        <span>Bookings: {rows.length}</span>
      </header>
      <main>
        <form onSubmit={(e) => { e.preventDefault(); book() }}>
          <label htmlFor="name">Your name</label>
          <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
          <label htmlFor="date">Date</label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <label htmlFor="slot">Time slot</label>
          <select id="slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option>09:00</option><option>10:00</option><option>11:00</option>
          </select>
          <label htmlFor="service">Service</label>
          <select id="service" value={service} onChange={(e) => setService(e.target.value)}>
            <option>Haircut</option><option>Shave</option><option>Colour</option>
          </select>
          <button type="submit">Book</button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
        <input type="search" aria-label="Search bookings" placeholder="Search bookings"
               value={q} onChange={(e) => setQ(e.target.value)} />
        <ul>
          {visible.map((r) => (
            <li key={r.id}>
              <span>{r.name}</span>
              <span>{r.date} {r.slot} {r.service}</span>
              <button type="button" onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))}>
                Cancel
              </button>
            </li>
          ))}
        </ul>
        {rows.length === 0 ? <p>No bookings yet</p> : null}
      </main>
      <footer><p>Fade &amp; Co — open 9:00 to 17:00</p></footer>
    </>
  )
}

import React from 'react'
import { initial } from './data.js'

export default function App() {
  const [rows, setRows] = React.useState(initial)
  const [form, setForm] = React.useState({ name: '', date: '2026-12-01', slot: '09:00', service: 'Haircut' })
  const [q, setQ] = React.useState('')
  const [error, setError] = React.useState('')

  const visible = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  function book() {
    if (!form.name.trim()) { setError('Please enter a name before booking.'); return }
    setError('')
    setRows((list) => [...list, { ...form, id: `b${Date.now()}` }])
    setForm({ ...form, name: '' })
  }

  return (
    <div className="page">
      <div className="bar">
        <div className="brand">Fade &amp; Co</div>
        <div>Bookings: {rows.length}</div>
      </div>
      <div className="body">
        <div className="form">
          <div><span>Your name</span></div>
          <div><input aria-label="Your name" type="text" value={form.name} onChange={set('name')} /></div>
          <div><input aria-label="Date" type="date" value={form.date} onChange={set('date')} /></div>
          <div>
            <select aria-label="Time slot" value={form.slot} onChange={set('slot')}>
              <option>09:00</option><option>10:00</option><option>11:00</option>
            </select>
          </div>
          <div>
            <select aria-label="Service" value={form.service} onChange={set('service')}>
              <option>Haircut</option><option>Shave</option><option>Colour</option>
            </select>
          </div>
          <div role="button" tabIndex={0} className="btn" onClick={book} onKeyDown={(e) => e.key === 'Enter' && book()}>
            Book
          </div>
        </div>
        {error ? <div role="alert" className="err">{error}</div> : null}
        <div>
          <input type="search" aria-label="Search bookings" placeholder="Search bookings"
                 value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="list">
          {visible.map((r) => (
            <div className="line" key={r.id}>
              <div className="grow">{r.name}</div>
              <div className="muted">{r.date} {r.slot} {r.service}</div>
              <div role="button" tabIndex={0} className="btn small"
                   onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))}
                   onKeyDown={(e) => e.key === 'Enter' && setRows((list) => list.filter((x) => x.id !== r.id))}>
                Cancel
              </div>
            </div>
          ))}
        </div>
        {rows.length === 0 ? <div className="muted">No bookings yet</div> : null}
      </div>
    </div>
  )
}

import { useState } from 'react';
import './index.css';

const TIME_SLOTS = ['09:00', '10:00', '11:00', '13:00'];
const SERVICES = ['Haircut', 'Shave', 'Colour'];

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function App() {
  const [bookings, setBookings] = useState([]);
  const [nextId, setNextId] = useState(1);

  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(TIME_SLOTS[0]);
  const [service, setService] = useState(SERVICES[0]);

  const [nameError, setNameError] = useState('');
  const [dateError, setDateError] = useState('');
  const [search, setSearch] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    let ok = true;

    if (!trimmed) {
      setNameError('Please enter a name for the booking.');
      ok = false;
    } else {
      setNameError('');
    }

    if (!date) {
      setDateError('Please pick a date.');
      ok = false;
    } else {
      setDateError('');
    }

    if (!ok) return;

    setBookings((prev) => [
      ...prev,
      { id: nextId, name: trimmed, date, time, service },
    ]);
    setNextId((n) => n + 1);
    setName('');
    setDate('');
    setTime(TIME_SLOTS[0]);
    setService(SERVICES[0]);
  }

  function cancelBooking(id) {
    setBookings((prev) => prev.filter((b) => b.id !== id));
  }

  const query = search.trim().toLowerCase();
  const visible = query
    ? bookings.filter((b) => b.name.toLowerCase().includes(query))
    : bookings;

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <span className="brand">
            <span className="brand-mark" aria-hidden="true">✂️</span>
            Sharp &amp; Co. Barbers
          </span>
          <span className="booking-count" aria-live="polite">
            Bookings: {bookings.length}
          </span>
        </div>
      </header>

      <main className="container main">
        <section className="hero">
          <h1>Book your chair</h1>
          <p>
            Walk-ins welcome, but a booking skips the queue. Pick a day, a slot
            and a service — we’ll have the clippers ready.
          </p>
        </section>

        <section className="card form-card" aria-labelledby="form-heading">
          <h2 id="form-heading">New appointment</h2>
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="name">
                  Name <span className="required" aria-hidden="true">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (e.target.value.trim()) setNameError('');
                  }}
                  onBlur={() => {
                    if (!name.trim()) setNameError('Please enter a name for the booking.');
                  }}
                  placeholder="e.g. Alex Carter"
                  aria-invalid={nameError ? 'true' : 'false'}
                  aria-describedby={nameError ? 'name-error' : undefined}
                />
                {nameError && (
                  <p className="field-error" id="name-error" role="alert">
                    {nameError}
                  </p>
                )}
              </div>

              <div className="field">
                <label htmlFor="date">
                  Date <span className="required" aria-hidden="true">*</span>
                </label>
                <input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (e.target.value) setDateError('');
                  }}
                  onBlur={() => {
                    if (!date) setDateError('Please pick a date.');
                  }}
                  aria-invalid={dateError ? 'true' : 'false'}
                  aria-describedby={dateError ? 'date-error' : undefined}
                />
                {dateError && (
                  <p className="field-error" id="date-error" role="alert">
                    {dateError}
                  </p>
                )}
              </div>

              <div className="field">
                <label htmlFor="time">Time slot</label>
                <select
                  id="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                >
                  {TIME_SLOTS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="service">Service</label>
                <select
                  id="service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                >
                  {SERVICES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                Book
              </button>
            </div>
          </form>
        </section>

        <section className="list-section" aria-labelledby="list-heading">
          <div className="list-header">
            <h2 id="list-heading">Upcoming bookings</h2>
            <div className="field search-field">
              <label htmlFor="search">Search by name</label>
              <input
                id="search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type a name…"
              />
            </div>
          </div>

          {bookings.length === 0 ? (
            <div className="card empty-state">
              <p>No bookings yet</p>
              <p className="muted">
                Use the form above to book your first appointment.
              </p>
            </div>
          ) : visible.length === 0 ? (
            <div className="card empty-state">
              <p>No bookings match “{search.trim()}”.</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSearch('')}
              >
                Clear search
              </button>
            </div>
          ) : (
            <ul className="booking-list">
              {visible.map((b) => (
                <li key={b.id} className="card booking-row">
                  <div className="booking-info">
                    <span className="booking-name">{b.name}</span>
                    <span className="booking-meta">
                      <span>{formatDate(b.date)}</span>
                      <span className="dot" aria-hidden="true">·</span>
                      <span className="num">{b.time}</span>
                      <span className="dot" aria-hidden="true">·</span>
                      <span className="badge">{b.service}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => cancelBooking(b.id)}
                    aria-label={`Cancel booking for ${b.name} on ${formatDate(b.date)} at ${b.time}`}
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <p>
            Sharp &amp; Co. Barbers — 12 Fade Lane, open Tue–Sat, 09:00–14:00.
          </p>
        </div>
      </footer>
    </div>
  );
}

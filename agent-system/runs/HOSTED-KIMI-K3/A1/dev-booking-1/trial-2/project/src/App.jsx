import { useState } from 'react';
import './index.css';

const TIME_SLOTS = ['09:00', '10:00', '11:00', '13:00'];
const SERVICES = ['Haircut', 'Shave', 'Colour'];

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function App() {
  const [bookings, setBookings] = useState([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(TIME_SLOTS[0]);
  const [service, setService] = useState(SERVICES[0]);
  const [nameError, setNameError] = useState('');
  const [search, setSearch] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (name.trim() === '') {
      setNameError('Please enter a name for this booking.');
      return;
    }
    setNameError('');
    setBookings((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        name: name.trim(),
        date,
        time,
        service,
      },
    ]);
    setName('');
    setDate('');
    setTime(TIME_SLOTS[0]);
    setService(SERVICES[0]);
  }

  function handleCancel(id) {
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
          <span className="brand">The Sharp Blade Barber Co.</span>
          <span className="booking-count">Bookings: {bookings.length}</span>
        </div>
      </header>

      <main className="container main">
        <section className="card form-card" aria-labelledby="form-heading">
          <h1 id="form-heading">Book an appointment</h1>
          <p className="lede">
            Walk-ins are welcome, but a booking guarantees your chair. Choose a
            date, a time slot and a service — we will take care of the rest.
          </p>

          <form onSubmit={handleSubmit} noValidate>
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
                  if (e.target.value.trim() !== '') setNameError('');
                }}
                onBlur={() => {
                  if (name.trim() === '') {
                    setNameError('Please enter a name for this booking.');
                  }
                }}
                placeholder="e.g. Alex Carter"
                aria-invalid={nameError ? 'true' : 'false'}
                aria-describedby={nameError ? 'name-error' : undefined}
              />
              {nameError && (
                <p id="name-error" className="error" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="date">Date</label>
                <input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="time">Time slot</label>
                <select
                  id="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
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

            <button type="submit" className="btn btn-primary">
              Book
            </button>
          </form>
        </section>

        <section className="card list-card" aria-labelledby="list-heading">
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
            <p className="empty">No bookings yet</p>
          ) : visible.length === 0 ? (
            <p className="empty">No bookings match “{search.trim()}”.</p>
          ) : (
            <ul className="booking-list">
              {visible.map((b) => (
                <li key={b.id} className="booking-row">
                  <div className="booking-info">
                    <span className="booking-name">{b.name}</span>
                    <span className="booking-meta">
                      {b.date ? formatDate(b.date) : 'No date chosen'} · {b.time} ·{' '}
                      {b.service}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleCancel(b.id)}
                    aria-label={`Cancel booking for ${b.name}`}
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
            The Sharp Blade Barber Co. · 12 Clipper Lane · Open Tue–Sat,
            09:00–14:00
          </p>
        </div>
      </footer>
    </div>
  );
}

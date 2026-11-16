import { useState } from 'react';
import './App.css';

const TIME_SLOTS = ['09:00', '10:00', '11:00', '13:00'];
const SERVICES = ['Haircut', 'Shave', 'Colour'];

function App() {
  const [bookings, setBookings] = useState([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [service, setService] = useState(SERVICES[0]);
  const [nameError, setNameError] = useState('');
  const [search, setSearch] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();

    if (name.trim() === '') {
      setNameError('Please enter a name');
      return;
    }

    setNameError('');
    setBookings((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: name.trim(),
        date,
        timeSlot,
        service,
      },
    ]);
    setName('');
    setDate('');
    setTimeSlot(TIME_SLOTS[0]);
    setService(SERVICES[0]);
  };

  const handleCancel = (id) => {
    setBookings((prev) => prev.filter((b) => b.id !== id));
  };

  const filteredBookings = bookings.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <h1 className="shop-name">The Sharp Blade Barber Shop</h1>
        <p className="booking-count">Bookings: {bookings.length}</p>
      </header>

      <main className="main">
        <form className="booking-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="name">Name</label>
            <div className="field-row">
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
              {nameError && <span className="error">{nameError}</span>}
            </div>
          </div>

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
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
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

          <button type="submit" className="book-btn">
            Book
          </button>
        </form>

        <div className="search-row">
          <label htmlFor="search">Search by name</label>
          <input
            id="search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter bookings..."
          />
        </div>

        {filteredBookings.length === 0 ? (
          <p className="empty">No bookings yet</p>
        ) : (
          <ul className="booking-list">
            {filteredBookings.map((b) => (
              <li key={b.id} className="booking-row">
                <div className="booking-info">
                  <span className="booking-name">{b.name}</span>
                  <span className="booking-detail">{b.date}</span>
                  <span className="booking-detail">{b.timeSlot}</span>
                  <span className="booking-detail">{b.service}</span>
                </div>
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => handleCancel(b.id)}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default App;

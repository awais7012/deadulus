import { useState } from 'react';
import './App.css';

function App() {
  const [bookings, setBookings] = useState([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [service, setService] = useState('Haircut');
  const [nameError, setNameError] = useState('');
  const [search, setSearch] = useState('');

  const handleBook = (e) => {
    e.preventDefault();
    if (name.trim() === '') {
      setNameError('Please enter a name');
      return;
    }
    setNameError('');
    setBookings([
      ...bookings,
      { id: Date.now(), name: name.trim(), date, time, service },
    ]);
    setName('');
    setDate('');
    setTime('09:00');
    setService('Haircut');
  };

  const handleCancel = (id) => {
    setBookings(bookings.filter((b) => b.id !== id));
  };

  const filtered = bookings.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Sharp Cuts Barber Shop</h1>
        <p className="count">Bookings: {bookings.length}</p>
      </header>

      <main className="main">
        <form className="form" onSubmit={handleBook}>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
            {nameError && <span className="error">{nameError}</span>}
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
              value={time}
              onChange={(e) => setTime(e.target.value)}
            >
              <option value="09:00">09:00</option>
              <option value="10:00">10:00</option>
              <option value="11:00">11:00</option>
              <option value="13:00">13:00</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="service">Service</label>
            <select
              id="service"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="Haircut">Haircut</option>
              <option value="Shave">Shave</option>
              <option value="Colour">Colour</option>
            </select>
          </div>

          <button type="submit" className="book-btn">
            Book
          </button>
        </form>

        <div className="search">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name..."
          />
        </div>

        {filtered.length === 0 ? (
          <p className="empty">No bookings yet</p>
        ) : (
          <ul className="list">
            {filtered.map((b) => (
              <li key={b.id} className="row">
                <div className="row-info">
                  <span className="row-name">{b.name}</span>
                  <span className="row-detail">
                    {b.date} · {b.time} · {b.service}
                  </span>
                </div>
                <button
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

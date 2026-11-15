import React, { useState } from 'react';
import { bookings } from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [search, setSearch] = useState('');

  const handleBook = () => {
    if (!name.trim()) {
      return;
    }
    bookings.push({ name, date, time, service });
    setName('');
    setDate('');
    setTime('');
    setService('');
  };

  const handleCancel = (index) => {
    bookings.splice(index, 1);
  };

  const filteredBookings = bookings.filter((booking) =>
    booking.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Barber Shop</h1>
        <span>Bookings: {bookings.length}</span>
      </header>
      <main className="main">
        <form onSubmit={(e) => { e.preventDefault(); handleBook(); }}>
          <label>
            Name:
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label>
            Date:
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          <label>
            Time:
            <select value={time} onChange={(e) => setTime(e.target.value)} required>
              <option value="">Select</option>
              <option value="09:00">09:00</option>
              <option value="10:00">10:00</option>
              <option value="11:00">11:00</option>
              <option value="13:00">13:00</option>
            </select>
          </label>
          <label>
            Service:
            <select value={service} onChange={(e) => setService(e.target.value)} required>
              <option value="">Select</option>
              <option value="Haircut">Haircut</option>
              <option value="Shave">Shave</option>
              <option value="Colour">Colour</option>
            </select>
          </label>
          <button type="submit">Book</button>
        </form>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name"
        />
        <ul className="bookings">
          {filteredBookings.length > 0 ? (
            filteredBookings.map((booking, index) => (
              <li key={index}>
                {booking.name} - {booking.date} at {booking.time} for {booking.service}
                <button onClick={() => handleCancel(index)}>Cancel</button>
              </li>
            ))
          ) : (
            <li>No bookings yet</li>
          )}
        </ul>
      </main>
      <footer className="footer">
        <p>© 2023 Barber Shop</p>
      </footer>
    </div>
  );
};

export default App;

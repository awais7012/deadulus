import React, { useState } from 'react';
import './App.css';
import bookingsData from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [bookings, setBookings] = useState(bookingsData);

  const addBooking = () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    setError('');
    setBookings(prev => [...prev, { id: Date.now().toString(), name, date, time, service }]);
    setName('');
    setDate('');
    setTime('');
    setService('');
  };

  const removeBooking = (id) => {
    setBookings(prev => prev.filter(b => b.id !== id));
  };

  const filteredBookings = bookings.filter(b => b.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="App">
      <header className="App-header">
        <h1>Barber Shop</h1>
        <p>Bookings: {filteredBookings.length}</p>
      </header>
      <main className="App-main">
        <form onSubmit={e => { e.preventDefault(); addBooking(); }}>
          <label>
            Name:
            <input type="text" value={name} onChange={e => setName(e.target.value)} />
            {error && <span role="alert" className="error">{error}</span>}
          </label>
          <label>
            Date:
            <input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </label>
          <label>
            Time:
            <select value={time} onChange={e => setTime(e.target.value)}>
              <option value="">Select time</option>
              <option value="09:00">09:00</option>
              <option value="10:00">10:00</option>
              <option value="11:00">11:00</option>
              <option value="13:00">13:00</option>
            </select>
          </label>
          <label>
            Service:
            <select value={service} onChange={e => setService(e.target.value)}>
              <option value="">Select service</option>
              <option value="Haircut">Haircut</option>
              <option value="Shave">Shave</option>
              <option value="Colour">Colour</option>
            </select>
          </label>
          <button type="submit">Book</button>
        </form>
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name" />
        <ul className="Bookings-list">
          {filteredBookings.length > 0 ? (
            filteredBookings.map(b => (
              <li key={b.id} className="Booking-item">
                <span>{b.name}</span>
                <span>{b.date}</span>
                <span>{b.time}</span>
                <span>{b.service}</span>
                <button onClick={() => removeBooking(b.id)}>Cancel</button>
              </li>
            ))
          ) : (
            <li className="Booking-empty">No bookings yet</li>
          )}
        </ul>
      </main>
      <footer className="App-footer">
        <p>&copy; 2023 Barber Shop</p>
      </footer>
    </div>
  );
};

export default App;

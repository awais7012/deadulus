import React, { useState } from 'react';
import { services } from './data';

// Utility function to generate a unique ID
const nextId = (prefix) => `${prefix}-${Math.random().toString(36).substr(2, 9)}`;

// Booking component
const Booking = ({ booking, onRemove }) => (
  <div className="booking">
    <span>{booking.name}</span>
    <span>{booking.date}</span>
    <span>{booking.time}</span>
    <span>{booking.service}</span>
    <button onClick={onRemove}>Cancel</button>
  </div>
);

// App component
const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const addBooking = () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    setError('');
    setBookings(prev => [...prev, { id: nextId('booking'), name, date, time, service }]);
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
    <div className="app">
      <header className="header">
        <h1>Barber Shop</h1>
        <span>Bookings: {filteredBookings.length}</span>
      </header>
      <form onSubmit={e => { e.preventDefault(); addBooking(); }}>
        <label>
          Name:
          <input type="text" value={name} onChange={e => setName(e.target.value)} aria-invalid={error ? 'true' : 'false'} aria-describedby="name-error" />
          {error && <div id="name-error" role="alert">{error}</div>}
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
            {services.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="submit">Book</button>
      </form>
      <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name" />
      <div className="bookings">
        {filteredBookings.length > 0 ? (
          filteredBookings.map(booking => (
            <Booking key={booking.id} booking={booking} onRemove={() => removeBooking(booking.id)} />
          ))
        ) : (
          <div className="empty-state">
            No bookings yet
          </div>
        )}
      </div>
    </div>
  );
};

export default App;

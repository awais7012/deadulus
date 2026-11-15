import React, { useState } from 'react';
import { services } from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const handleBook = () => {
    if (name.trim() === '') {
      alert('Please enter a name.');
      return;
    }
    setBookings([...bookings, { name, date, time, service }]);
    setName('');
    setDate('');
    setTime('');
    setService('');
  };

  const handleCancel = (index) => {
    const newBookings = [...bookings];
    newBookings.splice(index, 1);
    setBookings(newBookings);
  };

  const filteredBookings = bookings.filter((booking) =>
    booking.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Barber Shop</h1>
        <p>Bookings: {bookings.length}</p>
      </header>
      <main className="main">
        <form onSubmit={(e) => { e.preventDefault(); handleBook(); }}>
          <label htmlFor="name">Name:</label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <label htmlFor="date">Date:</label>
          <input
            type="date"
            id="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <label htmlFor="time">Time:</label>
          <select
            id="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          >
            <option value="">Select a time slot</option>
            <option value="09:00">09:00</option>
            <option value="10:00">10:00</option>
            <option value="11:00">11:00</option>
            <option value="13:00">13:00</option>
          </select>
          <label htmlFor="service">Service:</label>
          <select
            id="service"
            value={service}
            onChange={(e) => setService(e.target.value)}
            required
          >
            <option value="">Select a service</option>
            {services.map((service) => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>
          <button type="submit">Book</button>
        </form>
        <input
          type="text"
          placeholder="Search bookings by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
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
        <p>&copy; 2023 Barber Shop</p>
      </footer>
    </div>
  );
};

export default App;

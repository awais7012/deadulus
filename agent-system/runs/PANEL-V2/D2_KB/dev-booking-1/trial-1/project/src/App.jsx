import React, { useState } from 'react';
import { services } from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const validate = () => {
    if (!name.trim()) {
      return 'Name is required';
    }
    return null;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      return;
    }
    setBookings([...bookings, { name, date, time, service }]);
    setName('');
    setDate('');
    setTime('');
    setService('');
  };

  const handleCancel = (index) => {
    setBookings(bookings.filter((_, i) => i !== index));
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
      <form onSubmit={handleSubmit} className="form">
        <label htmlFor="name">Name:</label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!validate()}
          aria-describedby="name-error"
        />
        {validate() && <span id="name-error" role="alert">{validate()}</span>}
        <label htmlFor="date">Date:</label>
        <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label htmlFor="time">Time:</label>
        <select id="time" value={time} onChange={(e) => setTime(e.target.value)}>
          <option value="">Select time</option>
          <option value="09:00">09:00</option>
          <option value="10:00">10:00</option>
          <option value="11:00">11:00</option>
          <option value="13:00">13:00</option>
        </select>
        <label htmlFor="service">Service:</label>
        <select id="service" value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">Select service</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="submit">Book</button>
      </form>
      <div className="search">
        <label htmlFor="search">Search:</label>
        <input id="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ul className="bookings">
        {filteredBookings.length === 0 ? (
          <li>No bookings yet</li>
        ) : (
          filteredBookings.map((booking, index) => (
            <li key={index}>
              {booking.name}, {booking.date}, {booking.time}, {booking.service}
              <button onClick={() => handleCancel(index)}>Cancel</button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
};

export default App;

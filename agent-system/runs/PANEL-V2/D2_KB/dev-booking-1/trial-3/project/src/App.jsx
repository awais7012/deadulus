import React, { useState } from 'react';
import { services } from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const validate = (value, validators) => {
    return validators.reduce((error, validator) => {
      return error || validator(value);
    }, null);
  };

  const validateName = (value) => {
    return validate(value, [v => v.trim() === '' && 'Name is required']);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const error = validateName(name);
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
      <main className="main">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!validateName(name)}
              aria-describedby="name-error"
            />
            {validateName(name) && (
              <div id="name-error" role="alert">{validateName(name)}</div>
            )}
          </div>
          <div className="form-group">
            <label htmlFor="date">Date</label>
            <input
              type="date"
              id="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="time">Time</label>
            <select
              id="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            >
              <option value="">Select time</option>
              <option value="09:00">09:00</option>
              <option value="10:00">10:00</option>
              <option value="11:00">11:00</option>
              <option value="13:00">13:00</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="service">Service</label>
            <select
              id="service"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">Select service</option>
              {services.map((service) => (
                <option key={service.value} value={service.value}>
                  {service.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit">Book</button>
        </form>
        <div className="search">
          <input
            type="text"
            placeholder="Search bookings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <ul className="bookings">
          {filteredBookings.length > 0 ? (
            filteredBookings.map((booking, index) => (
              <li key={index} className="booking">
                <span>{booking.name}</span>
                <span>{booking.date}</span>
                <span>{booking.time}</span>
                <span>{booking.service}</span>
                <button onClick={() => handleCancel(index)}>Cancel</button>
              </li>
            ))
          ) : (
            <li className="empty-state">No bookings yet</li>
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

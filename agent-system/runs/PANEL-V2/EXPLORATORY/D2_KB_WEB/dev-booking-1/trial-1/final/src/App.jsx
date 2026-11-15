import React, { useState } from 'react';
import './App.css';

const bookings = [
  { id: '1', name: 'John Doe', date: '2023-10-01', time: '09:00', service: 'Haircut' },
  { id: '2', name: 'Jane Smith', date: '2023-10-02', time: '10:00', service: 'Shave' },
  { id: '3', name: 'Alice Johnson', date: '2023-10-03', time: '11:00', service: 'Colour' },
];

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filteredBookings, setFilteredBookings] = useState(bookings);

  const handleBook = () => {
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    setError('');
    const newBooking = { id: Date.now().toString(), name, date, time, service };
    setFilteredBookings([...filteredBookings, newBooking]);
    setName('');
    setDate('');
    setTime('');
    setService('');
  };

  const handleCancel = (id) => {
    setFilteredBookings(filteredBookings.filter(booking => booking.id !== id));
  };

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setFilteredBookings(bookings.filter(booking => booking.name.toLowerCase().includes(e.target.value.toLowerCase())));
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Barber Shop</h1>
        <p>Bookings: {filteredBookings.length}</p>
      </header>
      <main className="App-main">
        <form onSubmit={(e) => { e.preventDefault(); handleBook(); }}>
          <label htmlFor="name">Name:</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby="name-error"
          />
          {error && <div id="name-error" role="alert">{error}</div>}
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
            <option value="Haircut">Haircut</option>
            <option value="Shave">Shave</option>
            <option value="Colour">Colour</option>
          </select>
          <button type="submit">Book</button>
        </form>
        <input type="text" placeholder="Search by name" value={search} onChange={handleSearch} />
        <ul>
          {filteredBookings.length > 0 ? (
            filteredBookings.map(booking => (
              <li key={booking.id}>
                {booking.name}, {booking.date}, {booking.time}, {booking.service}
                <button onClick={() => handleCancel(booking.id)}>Cancel</button>
              </li>
            ))
          ) : (
            <li>No bookings yet</li>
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

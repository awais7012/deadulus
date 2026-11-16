import { useState } from 'react';

const TIME_SLOTS = ['09:00', '10:00', '11:00', '13:00'];
const SERVICES = ['Haircut', 'Shave', 'Colour'];

export default function App() {
  const [bookings, setBookings] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form state
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(TIME_SLOTS[0]);
  const [service, setService] = useState(SERVICES[0]);
  const [nameError, setNameError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!name.trim()) {
      setNameError('Name is required');
      return;
    }
    
    setNameError('');
    
    const newBooking = {
      id: Date.now(),
      name: name.trim(),
      date,
      time,
      service
    };
    
    setBookings([...bookings, newBooking]);
    
    // Reset form
    setName('');
    setDate('');
    setTime(TIME_SLOTS[0]);
    setService(SERVICES[0]);
  };

  const handleCancel = (id) => {
    setBookings(bookings.filter(booking => booking.id !== id));
  };

  const filteredBookings = bookings.filter(booking =>
    booking.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="app">
      <header className="header">
        <h1>Barber Shop</h1>
        <div className="booking-count">Bookings: {bookings.length}</div>
      </header>

      <main className="main">
        <form onSubmit={handleSubmit} className="booking-form">
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <div className="input-wrapper">
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (e.target.value.trim()) setNameError('');
                }}
                placeholder="Enter your name"
              />
              {nameError && <span className="error-message">{nameError}</span>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="date">Date</label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="time">Time</label>
            <select
              id="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            >
              {TIME_SLOTS.map(slot => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="service">Service</label>
            <select
              id="service"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              {SERVICES.map(svc => (
                <option key={svc} value={svc}>{svc}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="book-button">Book</button>
        </form>

        <div className="search-section">
          <input
            type="text"
            placeholder="Search by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="bookings-list">
          {filteredBookings.length === 0 ? (
            <p className="no-bookings">No bookings yet</p>
          ) : (
            filteredBookings.map(booking => (
              <div key={booking.id} className="booking-row">
                <div className="booking-info">
                  <span className="booking-name">{booking.name}</span>
                  <span className="booking-details">
                    {booking.date} at {booking.time} — {booking.service}
                  </span>
                </div>
                <button
                  onClick={() => handleCancel(booking.id)}
                  className="cancel-button"
                >
                  Cancel
                </button>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

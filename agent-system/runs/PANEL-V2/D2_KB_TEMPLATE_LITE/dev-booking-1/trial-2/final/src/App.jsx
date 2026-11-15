import React, { useState } from 'react';
import { Container, Section, Stack } from '@/components/ui';
import BookingForm from './components/ui/BookingForm';
import BookingList from './components/ui/BookingList';
import { services } from './data';

const App = () => {
  const [bookings, setBookings] = useState([]);

  const handleBook = (booking) => {
    setBookings([...bookings, booking]);
  };

  const handleRemove = (bookingToRemove) => {
    setBookings(bookings.filter(booking => booking !== bookingToRemove));
  };

  return (
    <Container width="lg">
      <Section size="normal" id="bookings">
        <h1>Bookings: {bookings.length}</h1>
        <BookingForm onBook={handleBook} />
        <BookingList bookings={bookings} onRemove={handleRemove} />
      </Section>
    </Container>
  );
};

export default App;

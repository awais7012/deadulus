import { useState } from 'react';
import { Container, Section, Stack } from '@/components/ui';
import BookingForm from './components/ui/BookingForm';
import BookingList from './components/ui/BookingList';
import { services } from './data';

const App = () => {
  const [bookings, setBookings] = useState([]);

  const addBooking = (booking) => {
    setBookings([...bookings, { ...booking, id: Date.now() }]);
  };

  const removeBooking = (id) => {
    setBookings(bookings.filter((booking) => booking.id !== id));
  };

  return (
    <Container width="lg">
      <Section size="normal" id="bookings">
        <h1>Bookings: {bookings.length}</h1>
        <BookingForm onBook={addBooking} />
        <BookingList bookings={bookings} onRemove={removeBooking} />
      </Section>
    </Container>
  );
};

export default App;

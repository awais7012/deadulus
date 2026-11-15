import { useState } from 'react';
import { Container, Section, Stack, Grid } from '@/components/ui';
import BookingForm from './components/ui/BookingForm';
import BookingList from './components/ui/BookingList';
import SearchInput from './components/ui/SearchInput';
import { services } from './data';

const App = () => {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const handleBook = (booking) => {
    setBookings([...bookings, booking]);
  };

  const handleRemove = (booking) => {
    setBookings(bookings.filter(b => b.name !== booking.name));
  };

  const filteredBookings = bookings.filter(b => b.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <Container width="lg">
      <Section size="normal" id="bookings">
        <Stack gap={4}>
          <Stack gap={2}>
            <h1>Bookings: {bookings.length}</h1>
            <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} />
          </Stack>
          <BookingForm onBook={handleBook} />
          <BookingList bookings={filteredBookings} onRemove={handleRemove} />
        </Stack>
      </Section>
    </Container>
  );
};

export default App;

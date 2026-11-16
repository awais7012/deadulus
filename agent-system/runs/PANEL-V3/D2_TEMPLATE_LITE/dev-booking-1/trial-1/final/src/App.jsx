import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, Select, EmptyState, SearchInput } from '@/components/ui';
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
    <Container width="lg">
      <Section size="normal" id="header">
        <h1>Barber Shop</h1>
        <Badge variant="neutral">Bookings: {bookings.length}</Badge>
      </Section>
      <Section size="normal" id="form">
        <Stack gap={4}>
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bookings"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            required
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <Select
            options={services}
            value={service}
            onChange={(e) => setService(e.target.value)}
            placeholder="Service"
            required
          />
          <Button variant="primary" onClick={handleBook}>
            Book
          </Button>
        </Stack>
      </Section>
      <Section size="normal" id="bookings">
        <Grid min={16} gap={6}>
          {filteredBookings.length > 0 ? (
            filteredBookings.map((booking, index) => (
              <Card key={index} variant="default">
                <Stack gap={2}>
                  <Stack gap={1}>
                    <h2>{booking.name}</h2>
                    <p>{booking.date}</p>
                    <p>{booking.time}</p>
                    <p>{booking.service}</p>
                  </Stack>
                  <Button variant="destructive" onClick={() => handleCancel(index)}>
                    Cancel
                  </Button>
                </Stack>
              </Card>
            ))
          ) : (
            <EmptyState title="No bookings yet" action={<Button variant="primary">Book an appointment</Button>} />
          )}
        </Grid>
      </Section>
    </Container>
  );
};

export default App;

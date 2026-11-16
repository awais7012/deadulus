import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, SearchInput, Select, EmptyState } from '@/components/ui';
import { services } from './data';

const App = () => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');

  const handleBook = () => {
    if (!name) {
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

  const filteredBookings = bookings.filter((booking) => booking.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <Container>
      <Section size="normal" subtitle="Bookings: {bookings.length}">
        <Stack gap={4}>
          <form onSubmit={(e) => { e.preventDefault(); handleBook(); }}>
            <Stack gap={4}>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="block w-full px-4 py-2 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                placeholder="Name"
                required
              />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="block w-full px-4 py-2 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                required
              />
              <Select
                options={services.map(service => ({ value: service, label: service }))}
                placeholder="Service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                required
              />
              <Select
                options={[
                  { value: '09:00', label: '09:00' },
                  { value: '10:00', label: '10:00' },
                  { value: '11:00', label: '11:00' },
                  { value: '13:00', label: '13:00' },
                ]}
                placeholder="Time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
              <Button variant="primary" type="submit">
                Book
              </Button>
            </Stack>
          </form>
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bookings"
          />
          <Grid min={16} gap={6}>
            {filteredBookings.length > 0 ? (
              filteredBookings.map((booking, index) => (
                <Card key={index} variant="default">
                  <div className="flex flex-col">
                    <div className="flex justify-between items-center">
                      <div className="flex flex-col">
                        <h3 className="text-lg font-medium text-gray-900">{booking.name}</h3>
                        <p className="text-sm text-gray-500">{booking.date} at {booking.time}</p>
                      </div>
                      <Button variant="destructive" onClick={() => handleCancel(index)}>
                        Cancel
                      </Button>
                    </div>
                    <p className="text-sm text-gray-500">{booking.service}</p>
                  </div>
                </Card>
              ))
            ) : (
              <EmptyState title="No bookings yet" action={() => {}} />
            )}
          </Grid>
        </Stack>
      </Section>
    </Container>
  );
};

export default App;

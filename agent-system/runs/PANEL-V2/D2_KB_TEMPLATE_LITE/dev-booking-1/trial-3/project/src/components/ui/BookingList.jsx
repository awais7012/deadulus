import { useState } from 'react';
import { Button } from '@/components/ui';

const BookingList = ({ bookings, onRemove }) => {
  const [filter, setFilter] = useState('');

  const filteredBookings = bookings.filter((booking) =>
    booking.name.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <Stack gap={4}>
      <SearchInput
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Search by name"
      />
      {filteredBookings.length > 0 ? (
        <Grid min={16} gap={6}>
          {filteredBookings.map((booking) => (
            <Card key={booking.id} variant="default">
              <Stack gap={2}>
                <Stack gap={1}>
                  <h3>{booking.name}</h3>
                  <p>{booking.date}</p>
                  <p>{booking.time}</p>
                  <p>{booking.service}</p>
                </Stack>
                <Button
                  variant="destructive"
                  onClick={() => onRemove(booking.id)}
                >
                  Cancel
                </Button>
              </Stack>
            </Card>
          ))}
        </Grid>
      ) : (
        <EmptyState
          title="No bookings yet"
          description="Bookings you create will appear here."
        />
      )}
    </Stack>
  );
};

export default BookingList;

import { EmptyState } from '@/components/ui';
import BookingItem from './BookingItem';

const BookingList = ({ bookings, onRemove }) => {
  if (bookings.length === 0) {
    return (
      <EmptyState
        title="No bookings yet"
        description="Bookings you create will appear here."
        action={<Button icon="plus">New booking</Button>}
      />
    );
  }

  return (
    <Stack gap={4}>
      {bookings.map(booking => (
        <BookingItem key={booking.name} booking={booking} onCancel={onRemove} />
      ))}
    </Stack>
  );
};

export default BookingList;

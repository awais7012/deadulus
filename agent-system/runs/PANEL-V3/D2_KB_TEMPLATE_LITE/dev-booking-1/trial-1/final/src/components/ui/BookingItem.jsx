import { Button } from '@/components/ui';

const BookingItem = ({ booking, onCancel }) => {
  return (
    <Stack gap={2}>
      <Stack gap={1}>
        <span>{booking.name}</span>
        <span>{booking.date}</span>
        <span>{booking.time}</span>
        <span>{booking.service}</span>
      </Stack>
      <Button variant="destructive" onClick={() => onCancel(booking)}>Cancel</Button>
    </Stack>
  );
};

export default BookingItem;

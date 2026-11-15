import React from 'react';
import { Button, Stack } from '@/components/ui';

const BookingItem = ({ booking, onRemove }) => {
  return (
    <Stack gap={2} direction="row" justify="space-between">
      <Stack gap={1}>
        <div>{booking.name}</div>
        <div>{booking.date}</div>
        <div>{booking.time}</div>
        <div>{booking.service}</div>
      </Stack>
      <Button variant="destructive" onClick={() => onRemove(booking)}>
        Cancel
      </Button>
    </Stack>
  );
};

export default BookingItem;

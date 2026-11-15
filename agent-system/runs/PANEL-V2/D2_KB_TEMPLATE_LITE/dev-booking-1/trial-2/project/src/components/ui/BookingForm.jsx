import React, { useState } from 'react';
import { Button, Input, Select, Stack } from '@/components/ui';
import { services } from '@/data';

const BookingForm = ({ onBook }) => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!name) newErrors.name = 'Name is required';
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length === 0) {
      onBook({ name, date, time, service });
      setName('');
      setDate('');
      setTime('');
      setService('');
    } else {
      setErrors(errors);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap={4}>
        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Select
          label="Time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          options={['09:00', '10:00', '11:00', '13:00']}
        />
        <Select
          label="Service"
          value={service}
          onChange={(e) => setService(e.target.value)}
          options={services.map(s => s.id)}
          placeholder="Select a service"
        />
        <Button type="submit" variant="primary">
          Book
        </Button>
      </Stack>
    </form>
  );
};

export default BookingForm;

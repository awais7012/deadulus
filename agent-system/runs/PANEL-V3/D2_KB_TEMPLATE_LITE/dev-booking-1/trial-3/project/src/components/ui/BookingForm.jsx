import { useState } from 'react';
import { Button, Input, Select } from '@/components/ui';

const BookingForm = ({ onBook }) => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [service, setService] = useState('');
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!name.trim()) newErrors.name = 'Name is required';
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
          options={[
            { value: '09:00', label: '09:00' },
            { value: '10:00', label: '10:00' },
            { value: '11:00', label: '11:00' },
            { value: '13:00', label: '13:00' }
          ]}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <Select
          label="Service"
          options={services}
          value={service}
          onChange={(e) => setService(e.target.value)}
        />
        <Button type="submit" variant="primary">
          Book
        </Button>
      </Stack>
    </form>
  );
};

export default BookingForm;

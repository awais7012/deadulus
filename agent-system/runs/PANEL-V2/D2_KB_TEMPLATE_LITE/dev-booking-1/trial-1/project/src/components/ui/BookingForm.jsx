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
    if (!name) newErrors.name = 'Name is required';
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onBook({ name, date, time, service });
    setName('');
    setDate('');
    setTime('');
    setService('');
    setErrors({});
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
          options={['09:00', '10:00', '11:00', '13:00']}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <Select
          label="Service"
          options={services.map(s => s.name)}
          value={service}
          onChange={(e) => setService(e.target.value)}
        />
        <Button type="submit" variant="primary">Book</Button>
      </Stack>
    </form>
  );
};

export default BookingForm;

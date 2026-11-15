import { Input } from '@/components/ui';

const SearchInput = ({ value, onChange }) => {
  return (
    <Input
      type="search"
      placeholder="Search bookings..."
      value={value}
      onChange={onChange}
      icon="search"
      iconAfter
    />
  );
};

export default SearchInput;

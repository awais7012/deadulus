import { forwardRef } from 'react';

const Select = forwardRef(({ options, placeholder, ...props }, ref) => (
  <select ref={ref} className="block w-full px-4 py-2 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary" {...props}>
    <option value="" disabled>{placeholder}</option>
    {options.map(option => (
      <option key={option.value} value={option.value}>{option.label}</option>
    ))}
  </select>
));

export default Select;

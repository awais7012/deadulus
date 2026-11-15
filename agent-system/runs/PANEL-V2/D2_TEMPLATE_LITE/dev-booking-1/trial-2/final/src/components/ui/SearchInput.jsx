import { forwardRef } from 'react';

const SearchInput = forwardRef(({ value, onChange, ...props }, ref) => (
  <div className="relative">
    <input
      ref={ref}
      type="search"
      value={value}
      onChange={onChange}
      className="block w-full px-4 py-2 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
      {...props}
    />
    {value && (
      <button type="button" onClick={() => onChange({ target: { value: '' } })} className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-400 hover:text-gray-500">
        <Icon name="close" size={16} />
      </button>
    )}
  </div>
));

export default SearchInput;

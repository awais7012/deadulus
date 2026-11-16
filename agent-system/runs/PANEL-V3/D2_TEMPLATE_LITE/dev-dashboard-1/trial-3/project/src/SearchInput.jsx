import React from 'react';

const SearchInput = ({ placeholder, value, onChange }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <Icon name="search" size={20} style={{ marginRight: 8 }} />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        style={{
          flex: 1,
          padding: 8,
          border: '1px solid var(--border)',
          borderRadius: 4,
          outline: 'none'
        }}
      />
    </div>
  );
};

export default SearchInput;

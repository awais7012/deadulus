import React from 'react';

const FilterChips = ({ filters, activeFilter, onFilterChange }) => {
  return (
    <div className="filter-chips">
      {filters.map(filter => (
        <button
          key={filter}
          className={filter === activeFilter ? 'active' : ''}
          onClick={() => onFilterChange(filter)}
        >
          {filter}
        </button>
      ))}
    </div>
  );
};

export default FilterChips;
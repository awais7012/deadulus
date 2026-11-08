import React from 'react';

const FilterButtons = ({ handleFilter, filter }) => {
  return (
    <div className="filter-buttons">
      <button onClick={() => handleFilter('all')} disabled={filter === 'all'}>All</button>
      <button onClick={() => handleFilter('light')} disabled={filter === 'light'}>Light</button>
      <button onClick={() => handleFilter('medium')} disabled={filter === 'medium'}>Medium</button>
      <button onClick={() => handleFilter('dark')} disabled={filter === 'dark'}>Dark</button>
    </div>
  );
};

export default FilterButtons;

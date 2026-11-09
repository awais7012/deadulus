import React from 'react';

const FilterChips = ({ selectedRoast, onRoastChange }) => {
  const roastLevels = ['Light', 'Medium', 'Dark'];

  return (
    <div className="filter-chips">
      {roastLevels.map(level => (
        <button
          key={level}
          onClick={() => onRoastChange(level)}
          className={selectedRoast === level ? 'selected' : ''}
        >
          {level}
        </button>
      ))}
    </div>
  );
};

export default FilterChips;

import React from 'react';

const RoastFilter = ({ selectedRoast, setSelectedRoast }) => {
  const roastLevels = ['Light', 'Medium', 'Dark'];

  return (
    <div className="roast-filter">
      {roastLevels.map(level => (
        <button
          key={level}
          onClick={() => setSelectedRoast(level)}
          className={selectedRoast === level ? 'selected' : ''}
        >
          {level}
        </button>
      ))}
    </div>
  );
};

export default RoastFilter;

import React from 'react';

const RoastLevelFilter = ({ onFilter }) => {
  const roastLevels = ['Light', 'Medium', 'Dark'];

  return (
    <div>
      {roastLevels.map(level => (
        <button key={level} onClick={() => onFilter(level)}>
          {level} Roast
        </button>
      ))}
    </div>
  );
};

export default RoastLevelFilter;

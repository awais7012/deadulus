import React from 'react';

const PriceDisplay = ({ value, compareAt }) => {
  return (
    <span>
      {compareAt && <span style={{ textDecoration: 'line-through', marginRight: 4 }}>{compareAt}</span>}
      <span>{value.toFixed(2)}</span>
    </span>
  );
};

export default PriceDisplay;

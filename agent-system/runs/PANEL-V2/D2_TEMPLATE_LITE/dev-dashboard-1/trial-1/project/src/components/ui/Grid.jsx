import React from 'react';

const Grid = ({ children, min, gap }) => {
  const minClass = min === 16 ? 'min-w-full' : '';
  const gapClass = gap === 6 ? 'gap-6' : '';
  return (
    <div className={`grid ${minClass} ${gapClass}`}>
      {children}
    </div>
  );
};

export default Grid;

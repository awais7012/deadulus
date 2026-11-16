import React from 'react';

const Stack = ({ children, gap, divide }) => {
  const gapClass = gap === 4 ? 'gap-4' : '';
  const divideClass = divide ? 'divide-y divide-gray-200' : '';
  return (
    <div className={`stack ${gapClass} ${divideClass}`}>
      {children}
    </div>
  );
};

export default Stack;

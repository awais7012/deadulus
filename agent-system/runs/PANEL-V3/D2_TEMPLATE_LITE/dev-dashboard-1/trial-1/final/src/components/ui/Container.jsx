import React from 'react';

const Container = ({ children, width }) => {
  const widthClass = width === 'lg' ? 'max-w-1100' : '';
  return (
    <div className={`container mx-auto px-4 ${widthClass}`}>
      {children}
    </div>
  );
};

export default Container;

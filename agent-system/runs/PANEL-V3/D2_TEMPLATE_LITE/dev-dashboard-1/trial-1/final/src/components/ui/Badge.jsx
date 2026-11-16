import React from 'react';

const Badge = ({ children, variant }) => {
  const variantClass = variant === 'neutral' ? 'bg-gray-200 text-gray-700' : '';
  return (
    <span className={`badge ${variantClass} px-2 py-1 rounded-lg`}>
      {children}
    </span>
  );
};

export default Badge;

import React from 'react';
import { Icon } from './Icon';

const Badge = ({ variant, children }) => {
  const variants = {
    neutral: 'bg-gray-200 text-gray-700',
    success: 'bg-green-100 text-green-700',
    warning: 'bg-yellow-100 text-yellow-700',
    danger: 'bg-red-100 text-red-700',
  };

  return (
    <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded ${variants[variant]}`}>
      {children}
    </span>
  );
};

export default Badge;

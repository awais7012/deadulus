import React from 'react';

const Icon = ({ name, size, strokeWidth, className }) => {
  const sizeClass = size === 20 ? 'w-5 h-5' : '';
  const strokeWidthClass = strokeWidth === 1.75 ? 'stroke-2' : '';
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      className={`${sizeClass} ${strokeWidthClass} ${className}`}
    >
      <path d={`M${name}`} />
    </svg>
  );
};

export default Icon;

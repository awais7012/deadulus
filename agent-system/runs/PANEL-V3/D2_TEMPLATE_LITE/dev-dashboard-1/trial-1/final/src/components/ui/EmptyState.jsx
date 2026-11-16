import React from 'react';

const EmptyState = ({ title, action }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <p className="text-lg mb-4">{title}</p>
      {action}
    </div>
  );
};

export default EmptyState;

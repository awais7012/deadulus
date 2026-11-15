import React from 'react';

const Card = ({ children, variant, actions, footer }) => {
  const variantClass = variant === 'default' ? 'bg-white shadow-md' : '';
  const actionsClass = actions ? 'flex justify-between items-center' : '';
  const footerClass = footer ? 'mt-4' : '';
  return (
    <div className={`card ${variantClass} rounded-lg border border-gray-200 p-4 ${actionsClass}`}>
      {children}
      {footer && <div className={footerClass}>{footer}</div>}
    </div>
  );
};

export default Card;

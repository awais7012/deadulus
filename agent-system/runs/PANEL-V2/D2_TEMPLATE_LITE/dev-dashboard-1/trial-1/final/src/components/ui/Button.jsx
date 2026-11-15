import React from 'react';

const Button = ({ children, variant, loading, disabled, icon, iconAfter, onClick }) => {
  const variantClass = variant === 'primary'
    ? 'bg-primary text-white hover:bg-primary-hover'
    : variant === 'secondary'
    ? 'bg-white text-primary border border-primary hover:bg-primary hover:text-white'
    : variant === 'outline'
    ? 'bg-white text-primary border border-primary hover:bg-primary hover:text-white'
    : variant === 'ghost'
    ? 'bg-white text-primary hover:bg-primary hover:text-white'
    : variant === 'destructive'
    ? 'bg-danger text-white hover:bg-danger-hover'
    : '';
  const loadingClass = loading ? 'opacity-50 cursor-not-allowed' : '';
  const disabledClass = disabled ? 'opacity-50 cursor-not-allowed' : '';
  const iconClass = icon ? 'mr-2' : '';
  const iconAfterClass = iconAfter ? 'ml-2' : '';
  return (
    <button
      className={`button ${variantClass} ${loadingClass} ${disabledClass} rounded-lg px-4 py-2`}
      onClick={onClick}
      disabled={loading || disabled}
    >
      {icon && <Icon name={icon} className={iconClass} />}
      {children}
      {iconAfter && <Icon name={iconAfter} className={iconAfterClass} />}
    </button>
  );
};

export default Button;

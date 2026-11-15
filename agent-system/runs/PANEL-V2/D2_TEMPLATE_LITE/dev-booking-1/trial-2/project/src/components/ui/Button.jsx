import { forwardRef } from 'react';

const Button = forwardRef(({ variant = 'primary', loading, disabled, icon, iconAfter, children, ...props }, ref) => {
  const base = 'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2';
  const primary = `${base} bg-primary text-white hover:bg-primary-hover`;
  const secondary = `${base} bg-white border border-gray-300 text-gray-700 hover:bg-gray-50`;
  const outline = `${base} border border-gray-300 text-gray-700 hover:bg-gray-50`;
  const ghost = `${base} bg-transparent text-gray-900 hover:bg-gray-50`;
  const destructive = `${base} bg-danger text-white hover:bg-danger-hover`;

  return (
    <button
      ref={ref}
      {...props}
      className={`${variant === 'primary' ? primary : variant === 'secondary' ? secondary : variant === 'outline' ? outline : variant === 'ghost' ? ghost : destructive} ${loading ? 'opacity-75 cursor-not-allowed' : ''}`}
      disabled={disabled || loading}
    >
      {icon && <Icon name={icon} size={16} className="mr-2" />}
      {children}
      {iconAfter && <Icon name={iconAfter} size={16} className="ml-2" />}
    </button>
  );
});

export default Button;

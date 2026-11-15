import { forwardRef } from 'react';

const Badge = forwardRef(({ variant = 'neutral', children }, ref) => (
  <span ref={ref} className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${variant}`}>
    {children}
  </span>
));

export default Badge;

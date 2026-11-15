import { forwardRef } from 'react';

const Card = forwardRef(({ variant = 'default', actions, footer, children }, ref) => (
  <div ref={ref} className={`bg-white border border-gray-200 rounded-lg shadow-md hover:shadow-lg transition-shadow ${variant}`}>
    <div className="p-4">{children}</div>
    {actions && <div className="border-t border-gray-200 p-4">{actions}</div>}
    {footer && <div className="border-t border-gray-200 p-4">{footer}</div>}
  </div>
));

export default Card;

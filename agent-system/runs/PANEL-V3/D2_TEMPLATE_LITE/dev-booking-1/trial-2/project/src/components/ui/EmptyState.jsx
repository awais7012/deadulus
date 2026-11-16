import { forwardRef } from 'react';

const EmptyState = forwardRef(({ title, action }, ref) => (
  <div ref={ref} className="flex flex-col items-center justify-center h-full">
    <p className="text-lg font-medium text-gray-900">{title}</p>
    {action && (
      <Button variant="primary" className="mt-4" onClick={action}>
        {action.label}
      </Button>
    )}
  </div>
));

export default EmptyState;

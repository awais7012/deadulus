import { forwardRef } from 'react';

const Grid = forwardRef(({ min = 16, gap = 6, children }, ref) => (
  <div ref={ref} className={`grid grid-cols-auto-fill gap-${gap} min-child-w-${min}`}>
    {children}
  </div>
));

export default Grid;

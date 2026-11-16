import { forwardRef } from 'react';

const Icon = forwardRef(({ name, size = 20, strokeWidth = 1.75, className }, ref) => (
  <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className={className}>
    <use href={`/icons/${name}.svg#icon`} />
  </svg>
));

export default Icon;

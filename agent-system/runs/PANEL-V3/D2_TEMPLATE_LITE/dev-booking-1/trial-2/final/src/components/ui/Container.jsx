import { forwardRef } from 'react';

const Container = forwardRef(({ width = 'lg', children }, ref) => (
  <div ref={ref} className={`max-w-${width} mx-auto px-4 sm:px-6 lg:px-8`}>
    {children}
  </div>
));

export default Container;

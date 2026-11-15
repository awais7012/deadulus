import { forwardRef } from 'react';

const Stack = forwardRef(({ gap = 4, divide, children }, ref) => (
  <div ref={ref} className={`flex flex-col gap-${gap} ${divide ? 'divide-y divide-gray-200' : ''}`}>
    {children}
  </div>
));

export default Stack;

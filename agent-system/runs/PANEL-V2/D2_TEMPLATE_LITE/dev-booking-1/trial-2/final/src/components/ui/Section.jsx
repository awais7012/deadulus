import { forwardRef } from 'react';

const Section = forwardRef(({ size = 'normal', subtitle, id, children }, ref) => (
  <section ref={ref} id={id} className={`mt-${size === 'normal' ? '16' : '24'}`}>
    {subtitle && <h2 className="text-xl font-medium text-gray-900">{subtitle}</h2>}
    {children}
  </section>
));

export default Section;

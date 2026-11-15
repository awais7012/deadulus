import React from 'react';

const Section = ({ children, size, subtitle, id }) => {
  const sizeClass = size === 'normal' ? 'py-16' : '';
  const subtitleClass = subtitle ? 'text-lg mb-4' : '';
  return (
    <section id={id} className={`section ${sizeClass}`}>
      {subtitle && <p className={subtitleClass}>{subtitle}</p>}
      {children}
    </section>
  );
};

export default Section;

import { useEffect } from 'react';

export default function Toast({ message, onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 2200);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="toast" role="status">
      <span className="toast-check">✓</span>
      {message}
    </div>
  );
}

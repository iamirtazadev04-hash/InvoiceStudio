import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/* [ref, className]: the class becomes "seen" the first time the element scrolls into view. */
export default function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          flushSync(() => setSeen(true));
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return [ref, seen ? 'seen' : undefined];
}

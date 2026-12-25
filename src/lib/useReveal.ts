import { useEffect, useRef } from 'react';

/**
 * Adds the `in` class to an element (which starts with `reveal`) the first time it scrolls into view.
 * Elements are visible by default if motion is reduced or IntersectionObserver is missing.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      el.classList.add('in');
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add('in');
            io.disconnect();
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
    // If it is already on screen (or above the fold), show it right away.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.94) {
      el.classList.add('in');
      io.disconnect();
    }
    return () => io.disconnect();
  }, []);

  return ref;
}

'use client';

import { useEffect } from 'react';

/**
 * Reveals elements marked with [data-reveal] as they scroll into view.
 * New elements (messages, search hits, summaries, view switches) are picked up
 * automatically with a MutationObserver. Users who ask for reduced motion see
 * everything at once.
 */
export default function Motion() {
  useEffect(() => {
    const markAll = () => {
      document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-revealed'));
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      markAll();
      const observer = new MutationObserver(markAll);
      observer.observe(document.body, { childList: true, subtree: true });
      return () => observer.disconnect();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    const scan = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
        if (!el.hasAttribute('data-reveal-observed')) {
          el.setAttribute('data-reveal-observed', 'true');
          observer.observe(el);
        }
      });
    };

    scan();
    const mutation = new MutationObserver(() => scan());
    mutation.observe(document.body, { childList: true, subtree: true });

    const onSwitch = () => window.requestAnimationFrame(scan);
    window.addEventListener('switch-view', onSwitch);
    window.addEventListener('resize', onSwitch);

    return () => {
      observer.disconnect();
      mutation.disconnect();
      window.removeEventListener('switch-view', onSwitch);
      window.removeEventListener('resize', onSwitch);
    };
  }, []);

  return null;
}

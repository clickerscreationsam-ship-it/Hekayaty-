import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'wouter';

/**
 * ScrollToTop Component
 *
 * Ensures that every page in HEKAYATY starts from the very top (0, 0).
 * Prevents the common SPA issue where clicking links from the footer
 * or lower page sections leaves the browser scrolled down on the new page.
 */
export function ScrollToTop() {
  const [location] = useLocation();

  // 1. Disable browser's automatic scroll restoration globally once
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    // 2. Immediate scroll on clicking any internal route link
    const handleDocumentClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement)?.closest?.('a');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      // If it's an internal route navigation (starts with / and not external/hash)
      if (href && href.startsWith('/') && !href.startsWith('//')) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }
    };

    document.addEventListener('click', handleDocumentClick, { capture: true, passive: true });

    return () => {
      document.removeEventListener('click', handleDocumentClick, { capture: true });
    };
  }, []);

  // 3. Reset scroll on every route transition (with multiple intervals for lazy chunks)
  useLayoutEffect(() => {
    // If the URL has an anchor, let it scroll to that element
    const hash = window.location.hash;
    if (hash) {
      try {
        const targetElement = document.querySelector(hash);
        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      } catch {
        // Fallback to top
      }
    }

    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        document.body.scrollTop = 0;
      }
    };

    // Immediate reset before paint
    resetScroll();

    // Next animation frame
    const rafId = requestAnimationFrame(resetScroll);

    // Timers to guarantee scroll stays at top even after lazy Suspense chunks load and expand DOM
    const t1 = setTimeout(resetScroll, 50);
    const t2 = setTimeout(resetScroll, 150);
    const t3 = setTimeout(resetScroll, 300);
    const t4 = setTimeout(resetScroll, 600);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [location]);

  return null;
}

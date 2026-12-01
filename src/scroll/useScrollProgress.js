import { useEffect } from 'react';
import Lenis from 'lenis';

export const scrollStore = {
  target: 0,
  current: 0,
  reducedMotion: false,
  lenis: null,
  listeners: new Set(),
};

export function subscribeScroll(fn) {
  scrollStore.listeners.add(fn);
  return () => scrollStore.listeners.delete(fn);
}

export function notifyScrollListeners() {
  for (const fn of scrollStore.listeners) {
    fn(scrollStore);
  }
}

function readNormalizedScroll() {
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

export function scrollToProgress(progress) {
  const clamped = Math.min(1, Math.max(0, progress));
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const y = clamped * maxScroll;

  if (scrollStore.lenis && !scrollStore.reducedMotion) {
    scrollStore.lenis.scrollTo(y, { duration: 1.1 });
  } else {
    window.scrollTo({ top: y, behavior: 'auto' });
    scrollStore.target = clamped;
    scrollStore.current = clamped;
    notifyScrollListeners();
  }
}

export function useScrollProgress() {
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lenis = null;
    let rafId = 0;

    const updateTarget = () => {
      const p = readNormalizedScroll();
      scrollStore.target = p;
      if (scrollStore.reducedMotion) {
        scrollStore.current = p;
        notifyScrollListeners();
      }
    };

    const stopLenis = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (lenis) {
        lenis.destroy();
        lenis = null;
        scrollStore.lenis = null;
      }
    };

    const startLenis = () => {
      stopLenis();
      if (scrollStore.reducedMotion) return;

      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.4,
      });
      scrollStore.lenis = lenis;

      lenis.on('scroll', () => {
        scrollStore.target = readNormalizedScroll();
      });

      const raf = (time) => {
        lenis.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    };

    const applyMotionPreference = () => {
      scrollStore.reducedMotion = mediaQuery.matches;
      document.documentElement.dataset.reducedMotion = mediaQuery.matches
        ? 'true'
        : 'false';
      if (mediaQuery.matches) {
        stopLenis();
        const p = readNormalizedScroll();
        scrollStore.target = p;
        scrollStore.current = p;
        notifyScrollListeners();
      } else {
        startLenis();
      }
    };

    applyMotionPreference();
    updateTarget();

    window.addEventListener('scroll', updateTarget, { passive: true });
    window.addEventListener('resize', updateTarget, { passive: true });
    mediaQuery.addEventListener('change', applyMotionPreference);

    return () => {
      stopLenis();
      window.removeEventListener('scroll', updateTarget);
      window.removeEventListener('resize', updateTarget);
      mediaQuery.removeEventListener('change', applyMotionPreference);
    };
  }, []);

  return scrollStore;
}

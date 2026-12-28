import { useSyncExternalStore } from 'react';

function matchMedia(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(query);
}

/**
 * Tracks a CSS media query. The first render already knows the answer, so
 * layout that depends on it never flashes; environments without `matchMedia`
 * (tests, older engines) report `false`.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const media = matchMedia(query);
      media?.addEventListener('change', listener);
      return () => media?.removeEventListener('change', listener);
    },
    () => matchMedia(query)?.matches ?? false,
    () => false,
  );
}

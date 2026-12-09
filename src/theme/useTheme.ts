import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { applyTheme, readStoredTheme, type ThemeChoice } from './theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeToSystemTheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getSystemPrefersDark(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(DARK_QUERY).matches;
}

/** Current theme choice plus the light/dark it resolves to (derived, never stored). */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(readStoredTheme);
  const systemPrefersDark = useSyncExternalStore(subscribeToSystemTheme, getSystemPrefersDark, () => false);

  useEffect(() => {
    applyTheme(choice);
  }, [choice]);

  const isDark = choice === 'dark' ? true : choice === 'light' ? false : systemPrefersDark;

  // Cycle order ensures the first click from 'system' immediately switches to the opposite
  // appearance, and every state knows the exact destination the next click will activate.
  const nextChoice: ThemeChoice =
    choice === 'system'
      ? systemPrefersDark
        ? 'light'
        : 'dark'
      : choice === 'dark'
        ? systemPrefersDark
          ? 'system'
          : 'light'
        : systemPrefersDark
          ? 'dark'
          : 'system';

  const cycle = useCallback(() => {
    setChoice(nextChoice);
  }, [nextChoice]);

  return { choice, nextChoice, isDark, setChoice, cycle };
}

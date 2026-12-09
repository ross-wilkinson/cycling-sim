/**
 * Theme persistence — mirrors ross-wilkinson.github.io and
 * openwearablevalidation.org so every app in the portfolio behaves the same way.
 *
 * Three states, not two: 'light' and 'dark' are explicit choices stamped as
 * `data-theme` on <html>; 'system' removes the attribute and lets
 * `prefers-color-scheme` decide (see index.css).
 */

export type ThemeChoice = 'light' | 'dark' | 'system';

// Also read by the pre-paint script in index.html — keep the two in sync.
export const THEME_STORAGE_KEY = 'rw-cycling-sim:theme';

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function readStoredTheme(): ThemeChoice {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', choice);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Persisting is optional; the applied theme still holds for this session.
  }
}

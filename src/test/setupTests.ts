import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';

// HashRouter reads the real jsdom window.location, which otherwise persists
// across tests within the same file (each test only remounts the React
// tree, not the browser location) — reset it so every test starts at "/".
beforeEach(() => {
  window.location.hash = '';
});

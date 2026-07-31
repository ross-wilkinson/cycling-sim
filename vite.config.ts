/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project page: served from <user>.github.io/cycling-sim/,
// so every asset URL must be prefixed with this base path.
export default defineConfig({
  base: '/cycling-sim/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setupTests.ts'],
    globals: true,
    css: true,
  },
});

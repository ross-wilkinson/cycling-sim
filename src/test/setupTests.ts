import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInThisContext } from 'node:vm';
import { beforeEach } from 'vitest';

// The app loads katex as a plain <script> global (see index.html and
// vite.config.ts / HOWTO.md Milestone 10 for why: esbuild corrupts a
// surrogate-escape regex in katex's tokenizer when it processes the file
// as an ES/CJS import). Tests need the same window.katex global, loaded the
// same way: executed as a bare top-level script via Node's `vm` module
// (not `require`, which — under this project's "type": "module" package.json
// — wraps a plain .js file in Node's own ESM/CJS interop and silently
// yields an empty module object instead of the real katex exports).
// `runInThisContext` evaluates the source with no module wrapper at all —
// no `exports`/`module`/`define` in scope — so the UMD wrapper's browser
// fallback branch (`root["katex"] = factory()`) runs, attaching directly to
// `globalThis`/`window`, exactly like a real <script> tag would.
// Resolved from process.cwd() (Vitest runs from the project root) rather
// than import.meta.url, which Vitest's module transform doesn't guarantee
// resolves to a real file:// URL inside setup files.
const katexSourcePath = resolve(process.cwd(), 'public/vendor/katex.min.js');
runInThisContext(readFileSync(katexSourcePath, 'utf8'));

// HashRouter reads the real jsdom window.location, which otherwise persists
// across tests within the same file (each test only remounts the React
// tree, not the browser location) — reset it so every test starts at "/".
beforeEach(() => {
  window.location.hash = '';
});

// jsdom never computes real layout (every element's clientWidth/Height is
// 0) and has no ResizeObserver at all — Recharts' <ResponsiveContainer>
// waits for a ResizeObserver callback to report a size before rendering
// any children, so without this stub every chart test would silently
// render an empty <div>. The stub reports a fixed, plausible size
// synchronously on observe() so charts render immediately.
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 600 });
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 400 });

class ResizeObserverStub implements ResizeObserver {
  #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  observe(target: Element) {
    const { clientWidth, clientHeight } = target as HTMLElement;
    const entry = {
      target,
      contentRect: { width: clientWidth, height: clientHeight, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0 },
    } as ResizeObserverEntry;
    this.#callback([entry], this);
  }
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;

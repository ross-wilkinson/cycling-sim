// katex is loaded via a plain <script> tag in index.html (see vite.config.ts
// and HOWTO.md Milestone 10 for why), not as an ES/CJS import, so it's only
// available as a browser global.
export {};

interface KatexRenderOptions {
  displayMode?: boolean;
  throwOnError?: boolean;
  errorColor?: string;
}

declare global {
  interface Window {
    katex: {
      renderToString: (tex: string, options?: KatexRenderOptions) => string;
    };
  }
}

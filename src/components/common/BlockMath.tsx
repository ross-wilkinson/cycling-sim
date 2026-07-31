import { useMemo } from 'react';

interface BlockMathProps {
  math: string;
}

/**
 * Renders LaTeX via the globally-loaded `window.katex` (see index.html and
 * vite.config.ts) rather than the `react-katex` package — react-katex's
 * import of `katex` as an ES/CJS module hits an esbuild bug that corrupts
 * multi-letter LaTeX commands (\theta, \tan, \times, \tfrac, \text, \quad).
 * Loading katex as a plain global script sidesteps the bug entirely since
 * the file never passes through esbuild's JS parser. See HOWTO.md
 * Milestone 10 for the full diagnosis.
 */
export function BlockMath({ math }: BlockMathProps) {
  const html = useMemo(() => window.katex.renderToString(math, { displayMode: true, throwOnError: false }), [math]);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

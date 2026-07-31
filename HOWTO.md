# How To Build This: A Fullstack Learning Guide

This is a from-scratch, teach-yourself guide to rebuilding this project. It's
written **as the project was built**, in the order it was built, including
dead ends — the goal isn't a polished retrospective, it's something you could
follow again later to re-derive the whole stack and understand *why* each
piece exists, not just *how* to invoke it.

Each section below corresponds to one build milestone. The repo itself is the
source of truth for exact code; this guide teaches the concepts and
decisions around it.

---

## Milestone 1: Project scaffold

### Why a build tool at all?

A browser can only execute plain JS/CSS/HTML — it doesn't understand
TypeScript, JSX, or "import this npm package." A **bundler** (here, Vite)
does three jobs: (1) transpiles TypeScript/JSX into plain JS, (2) resolves
`import` statements — including ones pointing into `node_modules` — into a
small number of actual files a browser can request, and (3) in dev mode,
does this on the fly and pushes changes into the running page without a full
reload (Hot Module Replacement, HMR), so editing a component updates the
screen in milliseconds instead of forcing a manual refresh.

**Why Vite specifically**, vs. older tooling like Create React App (CRA,
now discontinued) or a hand-rolled Webpack config: in dev mode, Vite doesn't
bundle your app at all — it serves your source files directly to the browser
as native ES modules and only transforms each file the browser actually
requests, using `esbuild` (written in Go, ~10-100x faster than JS-based
transpilers). That's why Vite's dev server starts in milliseconds regardless
of app size, where Webpack-based tooling has to bundle *something* upfront
before it can serve anything. For the production build, Vite switches to
Rollup, which is better than esbuild at producing small, optimally
tree-shaken bundles — dev prioritizes speed, prod prioritizes output size,
and Vite uses a different tool for each rather than compromising on one.

### What we ran

```sh
npm create vite@latest cycling-sim -- --template react-ts
cd cycling-sim
npm install
```

This scaffolds a minimal React+TypeScript project: `index.html` as the real
entry point (not generated — Vite treats HTML as a first-class asset),
`src/main.tsx` mounting the React tree into `<div id="root">`, and
`vite.config.ts` for build configuration. `--template react-ts` picks the
React+TypeScript variant of Vite's official templates (plain JS, Vue, Svelte,
etc. are also available) — TypeScript is applied consistently rather than
mixed in later, since retrofitting types onto an existing JS codebase is far
more work than starting typed.

### Adding the rest of the stack

```sh
npm install react-router-dom recharts lucide-react react-katex katex
npm install -D tailwindcss @tailwindcss/postcss postcss autoprefixer \
  vitest jsdom @testing-library/react @testing-library/jest-dom \
  eslint @eslint/js typescript-eslint globals \
  eslint-plugin-react-hooks eslint-plugin-jsx-a11y eslint-config-prettier \
  prettier @vitest/coverage-v8
```

Two categories, and the distinction matters: `dependencies` ship inside the
browser bundle users download (React, the router, chart/icon libraries —
anything your rendered UI actually needs at runtime); `devDependencies` are
tools that only run on your machine or in CI (the linter, formatter, test
runner, Tailwind's build-time CSS processor) and never reach the browser.
Get this wrong and you either bloat your production bundle with tooling code,
or ship a broken app because something the browser needed was only installed
as a dev dependency.

**A real snag worth knowing about**: `eslint-plugin-jsx-a11y`'s latest
release only declares support up to ESLint 9 in its `peerDependencies`, but
plain `npm install eslint` pulled ESLint 10 (the newest major at the time of
building this). npm refused to install with a peer-dependency conflict
error. The fix wasn't `--force` (which silently accepts a possibly-broken
dependency graph) — it was pinning explicitly: `npm install -D "eslint@^9"`.
**Lesson**: when npm reports a peer-dependency conflict, that's npm doing its
job — read which package caps which version, then pin the *older but
compatible* one deliberately, rather than forcing past the warning.

### ESLint's flat config (`eslint.config.js`)

Modern ESLint (v9+) replaced the old `.eslintrc.json`/`.eslintrc.js` format
with a **flat config**: a single JS file exporting an array of config
objects, each scoped to a `files` glob, merged in order. It's a plain JS
array instead of a special JSON schema with implicit cascading/extends
resolution — you can `console.log` it, and there's no "which `.eslintrc`
in which parent directory won" debugging. `typescript-eslint`'s
`tseslint.config(...)` helper is just a thin type-safe wrapper around
defining that array. Our config:

- Base JS + TypeScript recommended rules (`js.configs.recommended`,
  `tseslint.configs.recommended`).
- `eslint-plugin-react-hooks` — catches real bugs, not style nits: e.g. a
  `useEffect`/`useMemo` with a missing dependency is a silent stale-closure
  bug, not a stylistic preference. This project leans on custom
  `useReducer`/`useMemo` hooks (see Milestone 5), so this plugin earns its
  keep here specifically.
- `eslint-plugin-jsx-a11y` — accessibility lint rules (form labels, ARIA
  attributes) relevant to the rider parameter forms and file-upload dropzone
  built later.
- `eslint-config-prettier` **last** in the array — it doesn't add rules, it
  *disables* every ESLint rule that would conflict with Prettier's
  formatting opinions, so the two tools don't fight over things like
  semicolon placement. (We deliberately did **not** use
  `eslint-plugin-prettier`, which runs Prettier *as* an ESLint rule — that
  makes every formatting nit show up as a slow lint error instead of a fast
  `prettier --write`; keeping the tools separate is faster and the failure
  mode is clearer.)

### Tailwind CSS v4: config moved into CSS

If you've used Tailwind before, the biggest change in v4 is that
`tailwind.config.js` and its `content: [...]` array (telling Tailwind which
files to scan for class names) are gone by default. Content detection is now
automatic, and design tokens (colors, fonts) are declared directly in your
CSS via an `@theme` block:

```css
@import 'tailwindcss';

@theme {
  --color-bg: #0d1117;
  --color-rider1: #58a6ff;
  --color-rider2: #3fb950;
  --font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;
}
```

Every `--color-*`/`--font-*` variable here automatically becomes a utility
class (`bg-bg`, `text-rider1`, `font-sans`, ...) — no separate config file to
keep in sync with your CSS. This project's palette is a direct port of the
original R app's `bslib` dark theme (`bg="#0d1117"`, `primary="#58a6ff"`),
plus a second accent color for Rider 2 (`#3fb950`) so both riders stay
visually distinct across every chart and panel.

`postcss.config.js` wires `@tailwindcss/postcss` (Tailwind's v4 PostCSS
plugin — a separate package from `tailwindcss` itself now) plus
`autoprefixer` (adds vendor-prefixed CSS properties like `-webkit-` for older
browser support) into the build pipeline.

### `tsconfig.app.json`: two strictness flags worth understanding

```json
"strict": true,
"noUncheckedIndexedAccess": true
```

`strict` bundles several checks (`strictNullChecks`, `noImplicitAny`, etc.)
that TypeScript recommends as a set. `noUncheckedIndexedAccess` is the one
worth calling out specifically: without it, `routePoints[i]` has type
`RoutePoint` even if `i` is out of bounds — TypeScript just trusts you. With
it on, `routePoints[i]` has type `RoutePoint | undefined`, forcing you to
handle the empty/out-of-bounds case at the point of access. This matters a
lot in this project: the route-parsing and physics-solver code (Milestones
2-4) constantly indexes into arrays derived from user-uploaded files of
unknown length, and this flag turns "empty GPX file crashes with a cryptic
runtime error" into a compile-time reminder to handle it.

### `vite.config.ts`: `base` and merged Vitest config

```ts
export default defineConfig({
  base: '/cycling-sim/',
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['./src/test/setupTests.ts'] },
});
```

`base` matters specifically because this deploys to a GitHub Pages
**project page** (`<user>.github.io/cycling-sim/`, not the domain root) —
every asset URL Vite generates gets this prefix, and getting it wrong is a
classic "works on `localhost`, blank page on GitHub Pages" bug (assets
request `/assets/foo.js` when they need to request
`/cycling-sim/assets/foo.js`).

Vitest configuration lives inside the *same* file, under a `test` key, rather
than a separate `vitest.config.ts` — Vitest is built by the Vite team
specifically to reuse your Vite config (same plugins, same module
resolution), so anything that works in your app's dev server works
identically in tests. `environment: 'jsdom'` gives tests a simulated browser
DOM (`document`, `window`) without an actual browser — needed here because
this project's route parsers use `DOMParser` (Milestone 4) and its
components use React Testing Library.

### Verifying the scaffold

```sh
npm run typecheck   # tsc -b --noEmit
npm run lint        # eslint .
npm test            # vitest run
npm run build       # tsc -b && vite build
```

All four passing is the actual definition of "scaffold done" — not just
`npm run dev` loading a page. This is the four-command check to re-run after
every milestone from here on.

### CI, minus deploy (yet)

`.github/workflows/deploy.yml` runs those same four commands on every push
and pull request via GitHub Actions, so a regression is caught before it's
merged rather than discovered later. The **deploy** step (publishing `dist/`
to GitHub Pages) is deliberately left out until Milestone 9, once there's
real content worth publishing — see that section for the `actions/deploy-pages`
setup and why `HashRouter` (Milestone 6) means no `404.html` workaround is
needed.

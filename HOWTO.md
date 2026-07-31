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

---

## Milestone 2: The physics module

### Why this comes before any UI

`src/physics/` has zero dependency on React or the DOM — it's plain
TypeScript functions operating on plain objects. That's deliberate: it's the
part of the app where getting the math wrong is a real, silent-failure risk
(a UI bug is visible the moment you look at the screen; a wrong coefficient
in a power equation just quietly produces a plausible-looking but incorrect
number). Writing and fully testing this layer *before* there's any UI to
click through means every function can be verified independently, by
comparing its output against hand calculations and the original R app's
known behavior — the exact same tests keep passing forever after, regardless
of how the UI around them changes.

### Porting the equations (`power.ts`)

Each function here is a direct, literal port of one function from the source
`app.R` (see that file's `aerodynamic_power`, `rolling_resistance_power`,
`wheel_bearing_friction_power`, `potential_energy_power`, `total_power`) —
same math, TypeScript types instead of positional R arguments. Grouping the
four resistance terms into one `powerComponents()` function that both
`totalPower()` and the future power-breakdown chart pull from means there's
exactly one place that defines "these are the four things that make up total
power," rather than that list being implicitly duplicated everywhere it's
summed.

**A good sanity check when porting known physics/equations**: the source
app's default preset (a 57kg rider, 1620W metabolic power, 0.23 gross
efficiency, climbing an 8.1% grade) is explicitly modeled on Marco Pantani's
famous 37:35 Alpe d'Huez ascent — a real, independently documented result
(13.8km in 37m35s ≈ 6.12 m/s average). Solving this project's ported
equations for that same preset (see `power.test.ts`) lands right at ~6.12
m/s — a real-world number this code had no way to "know" in advance except
by the physics being ported correctly. When you're translating known
equations into new code, look for a case like this — an independently
verifiable real-world number — rather than only testing against numbers you
computed yourself with the same formulas (which would just confirm your
port is self-consistent, not that it's *correct*).

### The velocity solver (`solver.ts`) — and a bug bisection caught immediately

The interesting engineering decision here is picking **bisection** over
**Newton-Raphson** to solve `totalPower(v) = targetPower` for `v`. The
reasoning (also in the code comment above `solveGroundVelocity`): since
`totalPower(0)` is always exactly 0, the search bracket `[0, vMax]` always
starts validly signed at the low end, so there's no case where
Newton-Raphson's faster convergence would be worth its risk of overshooting
into a nonsensical negative velocity from a bad initial guess.

Writing the *test* for the "unreachable target" (`capped`) case surfaced a
real, non-obvious fact about this physics model that a purely-manual review
would likely have missed: aerodynamic drag grows with `v³`, but gravity's
downhill assist only grows linearly with `v`. So at high velocity (near the
solver's `vMax = 40`), **aerodynamic drag always wins**, regardless of how
steep the descent is — a first attempt at this test used a `-20%` grade
expecting it to be "unreachable at vMax," and it failed, because at v=40 m/s
even a steep -20% descent's gravity assist is completely swamped by aero
drag (`~4900W` of gravity assist vs. `~8850W` of aero drag at that speed).
It took an unrealistic `-60%` grade to actually produce the "capped" case in
the test. This also revealed that `totalPower(v)` isn't strictly monotonic
for descents — it can dip as v initially rises (gravity assist dominating at
first) before climbing back up (aero drag taking back over) — an inherited
quirk of the underlying model that the source R app has too (via `uniroot`,
which has the same ambiguity), not something introduced by choosing
bisection. **Lesson**: a test that fails because your assumption about the
system's behavior was wrong, rather than because your code has a bug, is
often the more valuable failure — it's the test doing exactly its job.

A second, more mundane bug the tests caught: an off-by-one in the iteration
counter (a `for (iterations = 1; iterations <= max; iterations++)` loop
whose final `iterations++` still ran once more right before the loop
condition failed, over-reporting by one). Caught immediately by a test
asserting `coarse.iterations === 4` for `maxIterations: 4` — exactly the
kind of boundary-condition bug that's easy to write and easy to miss without
a test pinning the exact expected count.

### VO2/VO2max (`vo2.ts`)

Straightforward composition of three small functions
(`relativeVO2` → `estimatedVO2maxRelative` → `estimatedVO2maxAbsolute`), the
last of which — absolute VO2max in L/min — didn't exist anywhere in the
source app; only the relative (mL/kg/min) figure was ever computed, and only
inside a buried static-mode table. Keeping this as one small composable
function (`computeVO2Profile`) rather than inlining the math into the UI
means the exact same call will work from both the existing static-comparison
mode and the new route head-to-head mode (Milestone 3) without forking the
logic.

### Try it yourself

```sh
npm test -- src/physics
```

All tests in `power.test.ts`, `solver.test.ts`, and `vo2.test.ts` should
pass. Try temporarily breaking one on purpose — e.g. change
`ENERGY_PER_LITER_O2` — and watch which tests fail; it's a fast way to build
intuition for how much test coverage actually pins down a given constant.

---

## Milestone 3: Orchestration (`simulate.ts`) — one code path for two UI modes

### The problem this solves

The whole point of building the physics layer first was to make this
milestone almost mechanical: `simulateStaticComparison()` (no route file —
the original app's mode) and `simulateRoute()` (the new head-to-head mode)
both exist *only* to call `solveGroundVelocity` + `powerComponents` +
`computeVO2Profile` in a loop shaped differently for each mode. Neither
function reimplements any physics — they're pure orchestration. This is
what guarantees the static comparison and the new route feature can never
silently drift apart in their assumptions; there's structurally nowhere for
a second, slightly-different copy of the solving logic to live.

`simulateRoute` re-runs the solver once per route point, substituting that
point's `gradientPct` into the rider's environment while holding wind, air
density, and gravity constant — direct translation of the source app's GPX
tab loop, minus the two bugs described in Milestone 2 (grid search /
`uniroot`-with-fallback) it used to have.

### `RiderConfig`: one type, two different internal shapes

`physics/types.ts` gained `RiderConfig`, grouped the way the UI presents it
(Physiology & Mass / Aero & Resistance / Environment — the source app's
three accordions), while the actual physics functions from Milestone 2 take
flatter `RiderPhysicalParams`/`RiderPhysiologyParams` objects. `simulate.ts`
holds two small private adapter functions
(`toRiderPhysicalParams`/`toRiderPhysiologyParams`) that translate between
them. This is a deliberate seam: UI/state code only ever needs to think in
`RiderConfig` (matching what a form actually collects), while the physics
functions stay shaped around what the *math* actually needs — neither side
has to compromise its natural shape for the other.

### Forward-declaring a type before its "owner" module exists

`simulateRoute` needs a `Route`/`RoutePoint` shape, but the actual GPX/TCX/FIT
parsing code doesn't exist yet (that's Milestone 4). Rather than block this
milestone on that one, `src/parsers/types.ts` was created now with just the
type definitions — no parsing logic — since `Route`/`RoutePoint` is a
contract multiple future modules (parsers, `simulate.ts`, and later the
route-upload UI) all need to agree on. `simulate.test.ts` builds these
objects by hand as small synthetic fixtures; Milestone 4's parser tests will
build the exact same shape from real GPX/TCX/FIT files. Sequencing it this
way — contract type first, real producer of that type later — is a useful
general pattern whenever module *B* depends on a type that's more naturally
"owned" by not-yet-built module *A*.

### A second real-world oracle, for free

Because `simulateStaticComparison`'s default-preset test reuses the exact
same Rider 1 config as Milestone 2's `power.test.ts`, the resulting finish
time comes out to ~37m35s for the 13.8km Alpe d'Huez distance — which is,
again, Pantani's actual documented KOM time, not a number this code was
told to produce. Getting the same real-world checkpoint validated a second
time, now through the orchestration layer instead of the raw power
functions, is a stronger correctness signal than either check alone.

### Try it yourself

```sh
npm test -- src/physics/simulate.test.ts
```

Try changing `simulateRoute` to *not* substitute `point.gradientPct` into
each rider's environment (i.e. leave `slopePct` as whatever was configured
for the whole ride) and watch the "monotonically increasing cumulative
time" and "higher-power rider wins" tests still pass, but the "same
solveGroundVelocity composition" test fail — a good illustration of why
that last test exists: some bugs only show up as a wrong *value*, not a
broken invariant.

---

## Milestone 4: Route parsers (GPX, TCX, FIT)

### Shared processing, format-specific extraction — why the split

Three parsers (`gpxParser.ts`, `tcxParser.ts`, `fitParser.ts`) each do exactly
one job: turn their raw format into a plain `RawTrackPoint[]`
(`{ lat, lon, elevationM, timestamp?, nativeDistanceM? }`) — nothing else.
All of the actual route *math* (haversine distance, elevation smoothing,
gradient calculation and clamping) lives once, in `routeProcessing.ts`,
called by `routeParser.ts` after whichever format-specific parser ran. The
alternative — each parser computing its own distances/gradients — would mean
three chances to introduce a subtle inconsistency between formats (e.g. one
parser clamping gradient to a different range than another) instead of one
piece of logic that's either right or wrong for all three formats at once.

### GPX and TCX: `DOMParser`, no library needed

Both are XML formats, and the browser (and jsdom, in tests) ships a
`DOMParser` built in — no parsing library needed for either. The trickiest
part of each is tolerance for real-world export quirks:

- **GPX**: some exporters omit the default XML namespace declaration
  entirely. `gpxParser.ts` tries a namespaced query first
  (`getElementsByTagNameNS('*', 'trkpt')`) and falls back to a plain
  `getElementsByTagName('trkpt')` if that comes back empty — the same
  fallback the source R app's `xml2`-based parser has.
- **TCX**: indoor-trainer exports (Zwift, TrainerRoad, etc.) frequently omit
  `<Position>` entirely, since there's no GPS fix indoors. `tcxParser.ts`
  treats a missing `<Position>` as `lat: null, lon: null` rather than
  throwing, and captures `<DistanceMeters>` as `nativeDistanceM` so
  `routeProcessing.ts` has something to compute distance steps from even
  without coordinates.

### FIT: a binary format needs a real decoder, not a bigger regex

FIT is Garmin/ANT+'s binary telemetry format — not text, not parseable with
`DOMParser` or hand-rolled string splitting. This project uses
**`@garmin/fitsdk`**, the official Garmin-maintained JavaScript SDK, chosen
over the smaller third-party `fit-file-parser` package specifically because
Garmin owns the FIT specification and will track new message types and
profile versions for as long as FIT exists — a meaningfully lower
maintenance-risk bet for code meant to keep working on a static site with no
backend to patch. The trade-off: it's lower-level than a
convenience-wrapper library. `decoder.read()` returns raw profile-shaped
messages (`messages.recordMesgs[]`, each with fields like `positionLat`,
`altitude`, `distance`, `timestamp`), and `fitParser.ts` maps those into the
same `RawTrackPoint` shape the other two parsers produce.

One conversion the SDK does *not* do automatically, and that tripped up a
first pass at this code: `positionLat`/`positionLong` decode as raw
**semicircle** integers (`int32`, where ±2³¹ maps to ±180°), not degrees.
The SDK's scale/offset system (which *does* auto-convert `altitude` from a
raw integer to real meters) doesn't cover this, because it isn't a
scale/offset pair — it's a different unit entirely. The fix is one explicit
line: `degrees = semicircleValue * (180 / 2**31)` in `fitParser.ts` (and the
inverse in the test fixture builder, below).

### A real FIT fixture, generated at test time instead of committed as a binary blob

FIT's binary format makes "just write a small fixture file by hand" not
an option the way it is for GPX/TCX's plain-text XML. Two choices existed:
commit a real `.fit` file (opaque in diffs, needs an external device or tool
to produce, and its provenance is invisible to a future reader) or generate
one programmatically. Since `@garmin/fitsdk` ships an `Encoder` alongside
its `Decoder` (used, among other things, to build `.fit` files rather than
just read them), `src/parsers/__fixtures__/buildFitFixture.ts` builds a
small, genuinely valid FIT binary at test time — a `file_id` message
followed by a handful of `record` messages — using the *same* library
`fitParser.ts` decodes with. This means the FIT tests exercise a real
encode/decode round trip through the actual SDK, not a mocked-out stand-in,
while keeping the fixture's construction fully readable and diffable as
TypeScript rather than opaque bytes.

Building that fixture required reading the SDK's own `Profile` definitions
(`node_modules/@garmin/fitsdk/src/profile.js`) to find the right numeric
message IDs — `0` for `file_id`, `20` for `record` — since the SDK doesn't
export named constants for these (see `HOWTO.md`'s note above about the
semicircle conversion for the other place this profile-reading was
necessary). When a library's public types don't expose something you need,
its source is often the fastest way to confirm the exact shape it expects,
especially for a spec-driven format like FIT where the "documentation" *is*
the profile definition.

### `routeParser.ts`: dispatch by extension, not MIME type

Browsers report `.fit` and `.tcx` files picked via a native file input with
an empty or generic MIME type (`application/octet-stream` at best) far more
often than a reliable, format-specific one — so `routeParser.ts` dispatches
purely on file extension. This is also where the three parsers' outputs
converge: whichever ran, its `RawTrackPoint[]` goes through the same
`computeDistanceAndGradient()` from Milestone 4's first section, and comes
out the other side as one `Route` — the shape `simulate.ts` (Milestone 3)
was already built against.

### Try it yourself

```sh
npm test -- src/parsers
```

All 11 parser test files should pass (71 tests total across the whole
project at this point). Try opening `buildFitFixture.ts` and passing a
`lat` outside ±180° or a `distanceM` that decreases between points — neither
is rejected by the encoder (FIT itself doesn't forbid it), which is a good
reminder that "the file decoded without error" and "the file contains
physically sensible data" are two different guarantees; only the latter is
this project's problem to handle, and it currently doesn't validate for it
— worth keeping in mind as a known gap rather than an oversight.

---

## Milestone 5: State — two Contexts, one reducer factory, no "results" state

### The re-render problem this avoids

The naive way to hold "two riders' worth of form state" in React is one
context (or one big `useState` object) keyed by rider ID. The problem: React
context has no field-level granularity — every component subscribed to a
context re-renders when *any* part of its value changes. With one shared
rider context, editing Rider 1's CdA field would re-render Rider 2's entire
panel too, even though nothing about Rider 2 changed. At this app's scale
that's not a performance emergency, but it's exactly the kind of habit that
becomes one at a larger scale, and it's easy to avoid from the start: two
**entirely separate** `React.createContext` + `useReducer` pairs, produced
by calling the same factory function (`createRiderConfigContext`) twice —
`riderOneContext.tsx` and `riderTwoContext.tsx` are three-line files each,
just an instantiation. Updating Rider 1 never even touches Rider 2's
reducer, so there's structurally nothing to re-render — this is verified
directly in `riderConfigContext.test.tsx` by asserting Rider 2's config
object keeps the exact same reference after a Rider 1 update (if the
reducer had run for Rider 2, even to produce an identical value, `useReducer`
would return a new object and the `toBe` reference check would fail).

### Why a *factory function* instead of one `RiderContext` used twice

You can't just render the same `<RiderContext.Provider>` twice and expect
two independent stores — a single `createContext()` call produces one
context whose nearest-`Provider`-wins lookup would let a nested second
Provider shadow the first, not run alongside it as a peer. Calling
`createRiderConfigContext(initialConfig)` twice instead produces two
distinct `Context` objects (each with its own module-private
`createContext()` call, its own `Provider`, and its own `useXConfig` hook)
that happen to share the exact same reducer logic — the "shared" part is the
*behavior*, not the *instance*.

### `RouteContext`: state container, not upload logic

`routeContext.tsx` deliberately holds nothing but state
(`{ route, status, error }`) and simple setters — it doesn't know how to
parse a file. `hooks/useRouteUpload.ts` is where `parseRouteFile`
(Milestone 4) actually gets called, where a thrown `RouteParseError`'s
message gets shown to the user versus a generic fallback for anything
else, and where loading/error states get set around that call. Splitting
"what state exists" from "what produces state transitions" this way means
the context stays trivially easy to reason about (it's just data), and the
upload logic stays testable without needing to render any UI beyond a bare
`renderHook`.

### No context for simulation *results* — derive, don't store

It would be tempting to add a third context holding "the current
simulation result," updated by an effect whenever rider configs or the
route change. `hooks/useSimulationResults.ts` deliberately does not do
this: `useStaticComparison`/`useRouteHeadToHead` are plain `useMemo` calls
around `simulateStaticComparison`/`simulateRoute` (Milestone 3). Storing
derived data as its own state invites it to drift out of sync with the
inputs it was derived from (a classic React bug class: forgetting to update
a `useEffect`'s dependency array, or updating state in the wrong order).
Recomputing on demand, memoized so it isn't wasted between re-renders with
unchanged inputs, has no way to go stale, because there's no separate copy
of the answer to go stale *from* the question — `useSimulationResults.test.ts`
checks both properties: the memoized result is referentially identical
across a re-render with unchanged rider configs, and a genuinely new object
appears when a config actually changes.

### Try it yourself

```sh
npm test -- src/context src/hooks
```

Then, once the UI shell exists (Milestone 6), open React DevTools' Profiler
tab, record a render while editing a single Rider 1 field, and confirm
Rider 2's component subtree shows zero renders — the automated reference-
equality check above is a proxy for this, but seeing it directly in the
Profiler is worth doing once to build real intuition for what "two
independent contexts" buys you over "one context, more carefully coded."

---

## Milestone 6: The UI shell — routing, nav, rider panels, dark theme

### `HashRouter` in practice

`app/App.tsx` wraps everything in `HashRouter` from `react-router-dom`,
with three routes (`/`, `/methodology`, `/about`) mapped to `SimulatorPage`,
`MethodologyPage`, `AboutPage`. `NavBar.tsx` uses `NavLink`, whose render-prop
form (`className={({isActive}) => ...}`) is how the active-tab underline
styling is derived — no manual "which page am I on" state needed anywhere,
the router already knows and hands it to you at the link level.

### Native `<details>`/`<summary>` instead of a hand-rolled accordion

`RiderParameterPanel.tsx` needed three collapsible sections (Physiology &
Mass, Aero & Resistance, Environment) — the original R app's `bslib`
accordion component. Rather than reach for a UI library or write
`useState`-per-section open/closed tracking, plain HTML `<details>`/
`<summary>` does the whole job: collapsible by default, keyboard-operable
(Enter/Space toggles, Tab moves between them), and screen-reader-announced
as expandable regions, all without a line of JavaScript. This is a good
general instinct to build: before reaching for a component library or
writing interaction-state code, check whether an native HTML element
already does exactly what's needed — it usually handles the accessibility
concerns better than a hand-rolled version would anyway.

### One `RiderParameterPanel`, driven entirely by props

`RiderParameterPanel` takes a `rider: RiderConfigContextValue` prop rather
than calling `useRiderOneConfig()`/`useRiderTwoConfig()` itself. Both hooks
are called once, at the top of `SimulatorPage`, and the resulting value
objects are passed down. This means the panel component has no idea whether
it's rendering Rider 1 or Rider 2 — it's pure UI over whatever config/setter
bundle it's handed, which is what makes it trivial to render two of them
side by side with only a `label`/`accentClassName` prop distinguishing them,
and easy to unit-test in isolation later without needing to mock a specific
context.

### A real cross-file bug: `window.location` persisting across tests

The very first `App.test.tsx` run had 3 of 4 tests pass and one fail in a
confusing way — a test asserting the Simulator page's tabs existed found
none, because the *previous* test in the same file had clicked a link to
`/about`, and `HashRouter` reads the actual `window.location.hash`, which
jsdom keeps around across tests within a file (each test only remounts the
React tree via `render()`, not the browser's simulated location). The fix —
resetting `window.location.hash = ''` in a global `beforeEach` inside
`src/test/setupTests.ts` — is a one-line change, but the lesson generalizes:
router tests are one of the few places a test's side effect can leak through
something that *isn't* React state (global browser APIs), so it's worth
deliberately resetting location/localStorage/etc. in shared test setup
before router-aware tests become common in a codebase, not after the first
confusing failure.

### Verifying it actually renders, not just that the DOM structure is right

Testing Library's queries (`getByRole`, `getByText`) prove the accessible
DOM structure is correct, but they run in jsdom, which doesn't load
stylesheets or compute layout — a test suite passing 100% is not proof that
Tailwind's dark theme is actually applying, that the two-column sidebar
layout doesn't overflow, or that nothing is silently unstyled. This
milestone was verified an extra way: `npm run dev`, then a small
Playwright script (`chromium.launch()` navigating a real headless Chromium
to `localhost:5173`) took real screenshots of the Simulator, Methodology,
and About pages and checked the browser console for errors. This isn't
something to do after every change, but it's worth doing at least once per
milestone that touches visual layout — it would have caught, for example, a
Tailwind `@theme` token typo that compiled fine but rendered as an
unstyled/black-on-black page, which no jsdom-based test could ever detect.

### Try it yourself

```sh
npm test -- src/app
npm run dev   # then open http://localhost:5173 and click around manually
```

Try resizing the browser window narrow enough to trigger the
`lg:flex-row` → stacked-column breakpoint in `SimulatorPage`, and confirm
the sidebar moves above the tab content rather than squeezing sideways —
this is the "modernize + intuitive UX" objective's mobile-responsiveness
half showing up concretely, not just a Tailwind class copied from a
tutorial.

---

## Milestone 7: Charts — and a real bug that turned out not to be one

### Static charts first, on purpose

`StaticBreakdownChart` (grouped bar) and `VelocityPowerChart` (line) were
built and wired in before the two harder route charts, per the build order —
both are single-operating-point data with no dual-axis or mixed-sign
stacking to fight. `simulate.ts` gained one small addition here:
`RiderStaticResult` now carries the full `powerComponents` breakdown at the
solved operating point (previously it only had `crankPowerW`,
`mechanicalPowerOutputW`, `velocityMs`), so `StaticBreakdownChart` doesn't
need its own separate call into the physics layer — it's still true that
`simulate.ts` is the one place static-mode and route-mode compose the
physics functions.

### A genuine rendering bug — from an unusual layout, not from Recharts

The first version of `VelocityPowerChart` tried to match the source app's
axis convention exactly (x = Power, y = Velocity) by giving each rider's
`<Line>` its own independent `data` array against one shared numeric
`<XAxis>`. Rendered in the browser, the curve appeared to stop dead partway
across the chart, with the operating-point dot floating disconnected far to
its right. Fix: switch to one merged dataset keyed by velocity (`{v,
rider1Power, rider2Power}`), which is both the more standard Recharts
pattern and side-steps whatever the per-Line-independent-data scaling issue
was — not worth root-causing further once a clean, idiomatic alternative
fixed it outright, and it also swapped the axes to the more conventional
x=velocity/y=power orientation as a side effect (a minor, deliberate
deviation from the source app's chart, noted in the component's docstring).

### A bug that *wasn't* one — Recharts' default line-draw animation

After the rewrite, a screenshot **still** looked identically broken — same
truncated-looking curve. Before assuming the fix hadn't worked, the actual
rendered SVG was inspected directly (`document.querySelectorAll
('.recharts-line-curve')`, reading each path's `d` attribute) rather than
re-guessing from a screenshot, and the path was already complete,
end-to-end, matching the expected curve exactly. The screenshot script was
only waiting 300ms after the tab switch before capturing — Recharts
animates `<Line>` entry by default, drawing it left-to-right over roughly
1.5 seconds via a stroke-dash reveal, so the screenshot was catching the
animation mid-progress and mistaking "not finished drawing yet" for "wrong
data." Waiting ~2s (or disabling the animation, or reading the SVG
attributes directly as done here) resolved it with zero code changes.
**Lesson, worth internalizing**: when a UI "bug" only shows up in a
screenshot, check the actual DOM/SVG state directly before spending time
debugging application logic — a screenshot is a snapshot of a point in
time, and plenty of UI libraries (Recharts very much included) animate by
default.

### Sign-stacked power breakdown: verified two ways, not just trusted from docs

`PowerBreakdownChart` uses Recharts' `stackOffset="sign"` on an `AreaChart`
to handle `potentialEnergyW` being positive while climbing and negative
while descending, alongside three always-positive components — the
documented first-class solution for mixed-sign stacks. Per the plan, this
wasn't taken on faith: `PowerBreakdownChart.test.tsx` renders the chart
against a synthetic route with a climb segment followed by a descent
segment and asserts none of the rendered `<path d="...">` strings contain
`NaN` — the failure mode a broken stack calculation would produce. This
component isn't wired into real UI yet (that's Milestone 8, once there's an
actual uploaded route with genuine elevation changes to feed it), so a full
visual check with real data is still pending; the automated geometry check
is what's verifiable now.

### Testing Recharts components at all required two jsdom polyfills

Every chart test initially failed with `<ResponsiveContainer>` rendering an
empty `<div>` — jsdom has no `ResizeObserver` (which `ResponsiveContainer`
uses to measure its container) and never computes real layout (every
element's `clientWidth`/`clientHeight` is always `0`). `setupTests.ts`
stubs both: a fixed `clientWidth`/`clientHeight` on `HTMLElement.prototype`,
and a minimal `ResizeObserver` polyfill whose `observe()` synchronously
invokes its callback with that fixed size. Without the polyfill actually
*calling* the callback (an easy thing to half-do — a no-op stub satisfies
the type but never fires), `ResponsiveContainer` waits forever for a size
report that never comes. This is a one-time setup cost that now unblocks
testing any future component built on `ResponsiveContainer`, not just
today's four chart components.

### A production bundle-size note, deliberately not fixed yet

`npm run build` now warns about a >500kB chunk (Recharts is not small).
Worth knowing about, not worth solving mid-build: the standard fix (route-
level code-splitting via dynamic `import()`, e.g. lazy-loading the
Simulator page's chart bundle separately from the About/Methodology pages)
is real, but premature here — better to make it once the app's full shape
is known (Milestone 9's CI/CD or a later polish pass) than to guess at chunk
boundaries now.

### Try it yourself

```sh
npm test -- src/components/charts
npm run dev   # Simulator -> Static Analysis / Static Power Breakdown tabs
```

Try temporarily setting `isAnimationActive={false}` on one of the `<Line>`
elements in `VelocityPowerChart` and reloading — a good way to see directly
what the "animation caught mid-draw" phenomenon above actually looks like,
by comparing a screenshot taken instantly against one with the animation
disabled entirely.

---

## Milestone 8: Route upload flow, KPI cards, and a plan change on the example

### A deliberate deviation from the plan: no real 2025 Tour de France stage

The original plan called for a bundled example pairing two named 2025 Tour
de France riders on a real stage GPX. That didn't happen, on purpose:
sourcing a genuine GPS track for a specific race stage isn't something to
fabricate, and this build has no reliable way to fetch one from a real
public source and verify its provenance. Asserting specific mass/CdA
numbers for real, named professional athletes as fact would also be
speculation this project shouldn't publish as if it were verified data.

Instead, the bundled example is an **explicitly-labeled synthetic**
approximation of the Alpe d'Huez climb — the same climb the app's own
default preset and origin story are already built around — generated
programmatically (`public/examples/alpe-dhuez-example.gpx`) rather than
hand-typed or fabricated as a fake "recording." The generator
(walked through below) targets the climb's genuinely public, well-documented
stats (13.8km, 8.1% average grade, starting near the real coordinates of
Bourg-d'Oisans) and produces a route that hits those numbers exactly — but
the file's own `<desc>` tag and the UI copy under the dropzone both say
outright that it's an illustrative synthetic profile, not a recorded ride.
The two paired rider presets (`CLIMBING_SPECIALIST_PRESET`,
`ROULEUR_PRESET` in `context/examplePresets.ts`) are similarly generic
archetypes — echoing the source app's own "Idea #3" teaching example
(does aero matter when climbing?) — rather than named real athletes.
**If you want a real professional race's GPS data**, download an actual
GPX/TCX/FIT export from a route-sharing platform and use the regular
upload path; that path has no such caveats, because it's parsing whatever
real file you give it.

### Generating a synthetic route that actually hits its target stats

The first attempt at the generator picked two real-world-plausible
lat/lon endpoints and linearly interpolated between them — which produced a
route only ~5.9km long with an 18% average grade, nowhere near the target.
The bug: straight-line distance between two towns is much shorter than the
actual winding 21-hairpin road distance between them, so interpolating
between fixed endpoints can't hit a specific *road* distance without
separately, correctly modeling every switchback's geometry.

The fix was to stop trying to hit a real endpoint at all, and instead walk
the path forward: starting from one real coordinate, take a fixed number of
fixed-length steps (`totalDistanceM / numSteps`) along a bearing that
zigzags (approximating switchbacks) but trends in one net direction, using
the standard spherical "destination point given start, bearing, and
distance" formula. This *guarantees* the total path length exactly matches
the target, regardless of how much the bearing wanders — distance accrues
from step count × step length, not from where the path happens to end up.
Elevation is assigned independently along the same parameter `t` (0 to 1)
with an easing curve, so both distance and average gradient can be hit
exactly. A one-line arithmetic bug in that easing formula (an extra
`× 0.95` factor) initially undershot the target elevation gain by about
3%— caught by writing a small verification script that re-parses the
generated file with the same haversine formula the app itself uses and
prints the resulting distance/gradient, rather than eyeballing the GPX.
**General lesson**: when generating synthetic data to hit specific target
statistics, verify by re-deriving those statistics from the generated
output using the same method the consuming code uses — not by inspecting
the generator's inputs and assuming the arithmetic downstream is correct.

### `RouteFileDropzone`, `RouteKpiCards`, and the new VO2max prominence

`RouteFileDropzone` is a plain styled `<input type="file">` plus a
drag-and-drop handler — no upload library needed for this. `RouteKpiCards`
is where the "predict each rider's absolute and relative VO2max" objective
becomes visible: the source app only ever computed *relative* VO2max, and
only inside a buried Static Analysis table cell. Here, both relative
(mL/kg/min) and absolute (L/min) VO2max get their own prominent card per
rider in the head-to-head results, front and center — the same
`computeVO2Profile` function from Milestone 2, just finally surfaced where
the stated objective asked for it.

### A real testing gotcha: `userEvent.upload()` respects `accept`

A test exercising "upload an unsupported file type, see an error" used
`userEvent.upload()` to select a `.txt` file against
`<input accept=".gpx,.tcx,.fit">` — and the test hung, timing out waiting
for an error that never appeared. Tracing it down (adding console logs to
confirm the file-select handler was never even called, then re-checking a
known-working GPX upload test using the identical mechanism) revealed the
real cause: `userEvent.upload()` faithfully replicates a real browser's
behavior of only allowing a file picker to select files matching an
`accept` filter — a `.txt` file literally isn't selectable through this
input in real life, so simulating that is *correct* library behavior, not
a bug. The fix wasn't in the app — it was recognizing the test scenario
itself was unrealistic, and replacing it with a more realistic and more
valuable one: a file with an *accepted* extension (`.gpx`) but unparseable
content, which is the error case that can actually happen to a real user
(a corrupted export, a misnamed file) and exercises the exact same
`RouteParseError` → alert-message path.

### Verified end-to-end with real (synthetic) data

Unlike Milestone 7's route charts (tested only against hand-built synthetic
fixtures), this milestone's Playwright pass drives the actual "Try an
example route" button in a real browser and screenshots the fully-loaded
result — KPI cards, elevation/time-gap chart, and power breakdown chart all
rendering from data that flowed through the real upload → parse →
`routeProcessing` → `simulateRoute` pipeline, not a mock. Because the
Alpe d'Huez example is a pure climb (no descent), this particular visual
check only exercises `PowerBreakdownChart`'s always-positive-components
case — the sign-crossing (climb + descent) case remains verified by
Milestone 7's automated fixture-based test rather than by this real-data
screenshot, which is a reasonable division: automated tests for the
crafted edge case, real-data screenshots for the common one.

### Try it yourself

```sh
npm test -- src/components/tabs src/components/upload src/components/kpi
npm run dev   # Simulator -> Route Head-to-Head -> "Try an example route"
```

Then try uploading a real GPX/TCX/FIT file exported from your own device or
a route-planning tool — that's the actual, unrestricted feature; the
bundled example exists only to make the head-to-head simulation visible
without requiring you to have a file on hand first.

---

## Milestone 9: CI/CD — flipping build-only to a real deploy

### What changed in `deploy.yml`

Milestone 1's workflow only ran lint/typecheck/test/build on every push and
PR — enough to catch regressions, not enough to publish anything. This
milestone added:

- `actions/upload-pages-artifact@v3` at the end of the `build` job, pointed
  at `dist/` (the same folder `npm run build` produces locally).
- A second `deploy` job, gated with
  `if: github.ref == 'refs/heads/main' && github.event_name == 'push'` —
  a pull request still runs the full build/lint/test to validate it, but
  only a push to `main` actually publishes. Without this guard, every PR
  from a fork would attempt to deploy, which is both wrong (unreviewed code
  going live) and would fail anyway (forks don't have the Pages deployment
  permissions).
- Top-level `permissions: pages: write, id-token: write` and a
  `concurrency` group named `pages` with `cancel-in-progress: false` — the
  standard shape GitHub's own `actions/deploy-pages` documentation
  specifies. The concurrency group specifically prevents two overlapping
  deploys from racing (e.g., two quick pushes to `main`) and clobbering
  each other mid-upload; `cancel-in-progress: false` means a second deploy
  queues behind the first rather than aborting it partway.

### Why no `404.html` copy step

A very common GitHub Pages recipe for single-page apps is: build normally,
then copy `dist/index.html` to `dist/404.html`, so that GitHub's static
server's 404 response for any unknown deep path (e.g. `/cycling-sim/about`)
still serves the app shell, which then lets client-side routing take over.
This project doesn't need that step at all, because of the `HashRouter`
decision made all the way back in Milestone 6: with a `#/about`-style URL,
the browser never sends the fragment to the server as part of the request
path in the first place — GitHub's server only ever sees a request for
`/cycling-sim/`, gets a normal 200, and the router reads the hash
client-side after the page loads. One architectural decision made early
(HashRouter over BrowserRouter) is the entire reason a whole category of
deploy-configuration complexity doesn't need solving later.

### What was verified, and what wasn't (and can't be, yet)

Everything checkable without an actual GitHub remote was checked:

- `npm ci` (exactly what CI runs, not `npm install`) succeeds against the
  committed lockfile.
- `npm run lint && npm run typecheck && npm test && npm run build` — the
  literal sequence the `build` job runs — all pass locally.
- `npm run preview` (serves the real production `dist/` build, not the dev
  server) was checked with Playwright against `http://localhost:4173/cycling-sim/`
  — the exact base path GitHub Pages will use — confirming every asset
  resolves (`base: '/cycling-sim/'` from Milestone 1 is doing its job) and
  there are zero failed network requests or console errors.
- The specific scenario `HashRouter` is supposed to fix — a **hard reload**
  on a deep link (`#/methodology`), not just an in-app client-side
  navigation to it — was checked against the same local preview server, and
  the page survives the reload correctly.

What's **not** verified yet, because it requires things only the repo
owner can do: an actual push to a real `github.com/<user>/cycling-sim`
remote, the one-time manual repo setting (Settings → Pages → Source =
"GitHub Actions" — the workflow's artifact upload silently does nothing
useful without this), and loading the real, live
`https://<user>.github.io/cycling-sim/` URL. Local `preview` + a correct
`base` config make it very likely this "just works" the first time it's
pushed, but "very likely" and "verified" are different claims — worth
being honest about which one this is.

### Try it yourself

```sh
npm ci                # exactly what CI runs — not npm install
npm run build
npm run preview       # serves dist/ at the real base path
```

Once you push this repo to GitHub and flip the Pages source setting
described above, watch the Actions tab for the first run — if it goes red,
it'll be on one of the four steps above, and you'll already know from this
milestone's local checks that it isn't a missing-dependency or build-config
problem, which narrows the search a lot.

---

## Milestone 10: Content, polish, and a genuine bundler bug

### Methodology and About pages

`MethodologyPage` ports the source app's glossary and equations, adds a
References section that was simply missing before (see below), and turns
the three "Comparison Ideas" from prose into one-click presets — clicking
"Load this preset" dispatches `LOAD_PRESET` into both rider contexts
(Milestone 5's reducer) and navigates to the Simulator via `useNavigate`, so
reading about an idea and trying it are one click apart instead of requiring
manual data entry. `AboutPage` rewrites the origin story fully past-tense
and pulls bio content from the site owner's resume (Google role explicitly
written as past — it ended December 2025, not current — see
`context/aboutContent.ts` for the single place this content lives). The
LinkedIn link stays a marked placeholder pending the real URL — never guess
one of these.

### A citation gap the source app had, closed (partially)

The source app's equations page cites Martin et al. (1998) for the power
model and Péronnet & Massicotte (1991) for the metabolic-power→VO2
conversion — but the 90% "fractional utilization of VO2max" assumption used
to back out estimated VO2max was never cited at all. The new References
section adds candidate citations for that gap (Péronnet & Thibault 1989;
Coyle et al. 1988), explicitly labeled as proposals for the site owner (a
PhD exercise physiologist) to confirm or replace — not asserted as verified
fact. When you don't have the authority to assert something as settled,
say so in the UI rather than presenting a guess with false confidence.

### A real, non-obvious bundler bug: esbuild corrupting KaTeX

This deserves its own section because of how long it took to actually
isolate, and because every intermediate hypothesis was wrong in an
instructive way. The initial symptom: every equation on the Methodology
page rendered with random red, broken-looking fragments — `\theta` showed
as a red "\t" followed by literal "heta" text, `\tan`/`\times`/`\tfrac`/
`\text`/`\quad` similarly broken, while `\cos`/`\sin`/`\rho`/`\pi` looked
fine.

**Hypothesis 1 (wrong): JS string-escape corruption.** `\t`, `\r`, etc. are
real JS escape sequences — a first instinct was that writing LaTeX inside
a plain JSX string attribute let TypeScript's compiler interpret `\theta`
as an actual TAB character followed by literal "heta". The fix seemed to
be `String.raw` template literals. Applying it changed nothing.

**Verifying instead of re-guessing**: rather than trying a third fix
blind, the actual runtime string was inspected directly —
`console.log(m.length, m.indexOf('theta'))` compared against hand-computed
expected values, confirmed byte-for-byte correct. This ruled out the
project's own source code entirely and redirected the investigation into
the dependency itself, which is the right move whenever you can pin down
that "my input is provably correct but the output is wrong" — the bug has
to be downstream.

**Hypothesis 2 (wrong): a react-katex/katex version mismatch.**
`react-katex` bundles its own nested `katex@0.16.47`, separate from this
project's top-level `katex@0.18.1` used for the CSS import. Both, called
directly via a small Node script (bypassing the app entirely), rendered
`\theta` perfectly — ruling out both a version mismatch and, more
importantly, ruling out KaTeX itself as buggy. The exact same full
equation string, run directly through either katex version, produced
correct output every time. Sequential multiple calls (in case of shared
mutable regex state between renders) were also tested and fine.

**Narrowing to the bundler specifically**: since direct Node calls to
katex worked but the browser-rendered app didn't, the served bundle was
inspected directly (`curl`-ing Vite's dep-optimizer output). It contained
literal Unicode replacement characters (`�`) exactly where katex's
tokenizer regex uses raw UTF-16 surrogate-boundary escapes
(`\uD800`-`\uDFFF`, used deliberately as individual boundary values in a
non-Unicode-flag character class — a valid, if unusual, regex technique
for matching astral-plane characters without the `u` flag). This is the
class of value that has **no valid standalone Unicode codepoint** — a lone
surrogate half only means something paired with its other half. esbuild is
written in Go, whose strings are UTF-8 internally; decoding a lone
surrogate escape into an internal representation and then re-encoding it
back out as UTF-8 has no valid encoding, and appears to fall back to the
Unicode replacement character. Confirmed as bundler-wide, not minification-
specific, by testing both Vite's dev server (esbuild dep pre-bundling) and
a full production build (Rollup + esbuild-based minification by default) —
both broken identically. Disabling minification for the dep pre-bundle
step, and separately trying `charset: 'utf8'`, changed nothing — the
corruption happens during esbuild's *parse*, not a separate minify pass.

**The fix that actually worked**: stop asking any JS bundler to process
katex's file at all. `public/vendor/katex.min.js` is a copy of katex's own
published UMD build, loaded via a plain `<script>` tag in `index.html` —
browsers execute this without any parse/re-serialize step from a bundler,
so the file's bytes reach the JS engine completely unmodified.
`src/components/common/BlockMath.tsx` is a ~10-line replacement for
`react-katex`'s `BlockMath`, calling `window.katex.renderToString` directly
instead of importing `katex` as a module. `react-katex` and the `katex` JS
import were removed entirely (the CSS import, `katex/dist/katex.min.css`,
is untouched — CSS goes through a completely different pipeline and was
never affected).

**One more real bug surfaced while writing the regression test for
this**: `src/test/setupTests.ts` needed the same `window.katex` global for
tests. The obvious approach — `require('../../public/vendor/katex.min.js')`
via `createRequire` — returned an empty `{}` object instead of the katex
API. Cause: this project's `package.json` has `"type": "module"`, and
under that setting, Node's `require()` of a plain `.js` file (not `.cjs`)
goes through Node's own ESM/CJS interop layer, which — for this
particular UMD wrapper shape — produced an empty synthetic module rather
than the real `module.exports` value. Renaming the file to `.cjs` fixed
`require()`, but was reverted: GitHub Pages' static server determines
Content-Type by file extension, and `.cjs` isn't a universally-recognized
JavaScript MIME type, which is a real (if classic-script-lenient) risk not
worth taking for a file that has to load correctly on a host this project
doesn't control. The actual fix: `node:vm`'s `runInThisContext`, which
evaluates the file's source as a bare top-level script with no module
wrapper at all — no `exports`/`module`/`define` in scope, exactly matching
what a real `<script>` tag provides — so the UMD wrapper's browser-fallback
branch runs correctly in both the test environment and the real page.

**`BlockMath.test.tsx` is a regression test for the original bug**,
rendering `\theta`/`\tan`/`\times`/`\quad`/`\rho`/`\cos` and a full
multi-command equation, asserting no `mathcolor` error-styling appears in
the output. Without this test, a well-intentioned future refactor (e.g.
"let's just import katex properly, the vendor-script thing looks hacky")
would silently reintroduce the exact bug this milestone spent the most
time on.

**The general lesson, worth carrying forward past this specific bug**:
when a fix doesn't work, re-verify your own inputs before reaching for a
second fix — and when several plausible-sounding hypotheses all turn out
false, that's a sign the bug is one layer further away than you think
(in this case: not the source string, not React, not react-katex's version,
not minification specifically — the bundler's fundamental JS parser, which
almost nobody would guess first, and which nobody using katex with a
Unicode-safe consuming environment would ever hit).

### Try it yourself

```sh
npm test -- src/components/common/BlockMath.test.tsx
npm run build && npm run preview   # confirm the fix holds in a real production build too
```

Try temporarily reverting `BlockMath.tsx` to use `react-katex` instead
(`import { BlockMath } from 'react-katex'`) and re-running the test file —
watching it fail is a good way to confirm the regression test actually
tests something, not just that it passes today.

---

## Concepts learned: an index

This project set out to be a vehicle for learning common fullstack tooling,
not just a rewrite. Here's where each concept actually showed up — not as
abstract definitions, but as concrete decisions made under real constraints.
Revisit these sections directly when you want the *why*, not just the
pointer.

**Build tooling** (what a bundler/dev-server actually does, and where it
can go wrong)
- Why Vite specifically — esbuild for dev speed, Rollup for production
  bundle quality (Milestone 1, "Why a build tool at all?").
- ESLint's flat config as a plain array instead of a special cascading
  format (Milestone 1, "ESLint's flat config").
- Tailwind v4 moving design tokens from a JS config file into CSS
  `@theme` (Milestone 1, "Tailwind CSS v4: config moved into CSS").
- **The deepest lesson of the whole project**: a real esbuild bug
  corrupting a third-party library's regex during bundling, found by
  systematically ruling out every *other* layer first (your own code, the
  library's version, the library's correctness in isolation) before
  concluding the bundler itself was at fault (Milestone 10, "A real,
  non-obvious bundler bug"). This is the one to reread the next time
  something "impossible" is happening in a build pipeline you didn't
  write.

**State management** (React Context + `useReducer`, chosen deliberately
over Redux/Zustand for this project)
- Two independent context+reducer pairs from one factory function, instead
  of one context keyed by ID, to avoid cross-component re-renders
  (Milestone 5, "The re-render problem this avoids").
- Deriving results via memoized hooks instead of storing them as their own
  state, so there's no separate copy of an answer that can go stale
  (Milestone 5, "No context for simulation results").

**Static typing** (TypeScript beyond "add type annotations")
- `noUncheckedIndexedAccess` as a targeted defense for array access on
  data of unknown length — uploaded route files (Milestone 1,
  "`tsconfig.app.json`: two strictness flags worth understanding").
- Writing an ambient module declaration (`.d.ts`) when a real npm
  package's published types are broken or, as it turned out, unusable at
  all — `react-katex.d.ts` (written, then deleted once `react-katex` was
  dropped entirely) and its replacement `katex-global.d.ts`, both
  Milestone 10.
- A forward-declared type contract (`Route`/`RoutePoint`) letting one
  module (`simulate.ts`) be built and tested before the module that
  "owns" the type (the parsers) existed yet (Milestone 3,
  "Forward-declaring a type before its owner module exists").

**Unit testing** (Vitest, and what's actually worth testing)
- Concentrating rigorous test coverage on the two riskiest, highest-value
  pieces — the velocity solver, the FIT binary parser — rather than
  spreading effort evenly (Milestone 2, "The velocity solver"; Milestone
  4, "FIT: a binary format needs a real decoder").
- Generating a test fixture with the same library under test (a real FIT
  file built with `@garmin/fitsdk`'s own `Encoder`) instead of a
  hand-typed approximation (Milestone 4, "A real FIT fixture"). The same
  pattern reappears in Milestone 10's `BlockMath` tests.
- jsdom as a test environment doesn't give you web platform APIs like
  `ResizeObserver` for free (Milestone 7, "Testing Recharts components at
  all required two jsdom polyfills").
- Writing a regression test *for a bug you just fixed*, not just moving on
  once it's fixed (Milestone 10, "A real, non-obvious bundler bug").
- A test failing can mean your assumption about the system was wrong, not
  that your code has a bug — worth distinguishing before "fixing"
  anything (Milestone 2, "The velocity solver").

**CI/CD** (GitHub Actions, build→test→deploy)
- Build/lint/test on every push from day one, before there's anything
  worth deploying (Milestone 1, "CI, minus deploy (yet)").
- Gating the deploy job to pushes on `main` only (not PRs), and why
  `HashRouter` (a state-management/routing decision from Milestone 6)
  eliminates an entire category of GitHub-Pages-specific deploy config
  (Milestone 9, "What changed in deploy.yml").
- The difference between "verified locally" and "verified in production" —
  and being explicit about which claim you're actually making (Milestone
  9, "What was verified, and what wasn't").

**A meta-lesson that isn't tied to one milestone**: several of the hardest
bugs in this project (Milestone 6's `window.location` leak, Milestone 7's
Recharts animation "bug" that wasn't one, Milestone 10's esbuild/katex
saga) were only resolved by looking at the actual runtime state directly
— a rendered DOM, an SVG path's `d` attribute, a `console.log` of an exact
string length — rather than reasoning further about what *should* be
happening. When a fix doesn't work, or a symptom doesn't match any
plausible cause, that's the signal to stop guessing and go inspect
reality directly.

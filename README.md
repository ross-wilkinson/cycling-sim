# Metabolic Cycling Performance Simulator

A React + TypeScript rewrite of the [metabolic-cycling-perf](../metabolic-cycling-perf)
R Shiny app: simulate head-to-head cycling performance, VO2max, and race
outcomes between two riders — either from manually-entered parameters, or
from an uploaded GPX/TCX/FIT route file.

See [`HOWTO.md`](./HOWTO.md) for a from-scratch build guide explaining how
this project was put together and why, milestone by milestone.

## Scripts

```sh
npm run dev            # start the Vite dev server
npm run build           # typecheck + production build to dist/
npm run preview         # locally preview the production build
npm test                 # run the Vitest suite once
npm run test:watch       # run Vitest in watch mode
npm run test:coverage    # run Vitest with coverage
npm run lint              # ESLint
npm run lint:fix          # ESLint with autofix
npm run format             # Prettier --write
npm run typecheck          # tsc, no emit
```

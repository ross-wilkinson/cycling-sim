<div align="center">

<h1>Tour de France Simulator</h1>

<p><code>cycling-sim</code> — Metabolic cycling performance, VO<sub>2max</sub>, and Tour de France stage simulation from GPX/TCX/FIT routes and physiological parameters.</p>

<p>
  <a href="https://ross-wilkinson.github.io/cycling-sim/"><img src="https://img.shields.io/badge/Live_App-GitHub_Pages-0071E3?style=flat-square" alt="Live App" /></a>
  <img src="https://img.shields.io/badge/React_19_%C2%B7_TypeScript-Vite-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19 · TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Tours-2022%E2%80%932027_%C2%B7_126_Stages-EAB308?style=flat-square" alt="2022–2027 Tours · 126 Stages" />
</p>

<a href="https://ross-wilkinson.github.io/cycling-sim/">
  <img src="docs/assets/app-hero.png" alt="Tour de France Simulator — Tour Mode stage archetype and breakaway analysis in dark mode" width="100%" />
</a>

</div>

## What's Inside

| Page | Live Route | What It Does |
| :--- | :--- | :--- |
| **Tour Mode** | [`/#/`](https://ross-wilkinson.github.io/cycling-sim/#/) / [`/#/tour`](https://ross-wilkinson.github.io/cycling-sim/#/tour) | Models `2022–2027` Tour de France stages (`126` stages, `100 m` elevation steps) across `Climber`, `All-Rounder`, and `Rouleur` archetypes, bunch drafting thresholds, and solo breakaway survival windows. |
| **Simulator** | [`/#/simulator`](https://ross-wilkinson.github.io/cycling-sim/#/simulator) | Head-to-head physics simulator comparing two riders from Tour start-list presets, manual parameters, or uploaded **GPX / TCX / FIT** routes with ISA altitude air density, VO<sub>2max</sub> estimates, and equivalence solvers (`ΔW`, `Δkg`, `ΔCdA`). |
| **Under the Hood** | [`/#/methodology`](https://ross-wilkinson.github.io/cycling-sim/#/methodology) | One-click comparison presets, full parameter glossary, KaTeX-rendered governing equations, and literature references. |
| **About** | [`/#/about`](https://ross-wilkinson.github.io/cycling-sim/#/about) | Origin story behind the Alpe d'Huez gross-efficiency model, author background, and contact links. |

> A React + TypeScript rewrite of the [`metabolic-cycling-perf`](../metabolic-cycling-perf) R Shiny app. See [`HOWTO.md`](./HOWTO.md) for a from-scratch, milestone-by-milestone build guide explaining how the stack was put together and why.

## How It Works

- **Road Cycling Power &amp; Bisection Solver**: Computes aerodynamic drag (`P_AT`), rolling resistance (`P_RR`), wheel-bearing friction (`P_WB`), and potential energy (`P_PE`) using [Martin et al. (1998)](https://doi.org/10.1123/jab.14.3.276), scaled by drivetrain efficiency (`97.6%` default), and solves ground velocity `V_G` via bracketed bisection on `[0, 40 m/s]`.
- **Metabolic Power &amp; VO<sub>2max</sub> Estimation**: Converts metabolic power to oxygen uptake via the [Péronnet &amp; Massicotte (1991)](https://pubmed.ncbi.nlm.nih.gov/1645211/) nonprotein respiratory-quotient constant (`348.67`), estimating relative (`mL·kg⁻¹·min⁻¹`) and absolute (`L·min⁻¹`) VO<sub>2max</sub> across a `60–95%` fractional utilization slider (`85%` default).
- **Tour Peloton &amp; Breakaway Engine**: Clusters `2022–2027` Tour start lists into `Climber`, `All-Rounder`, and `Rouleur` archetypes, applies allometric power scaling and Du Bois–scaled frontal area, models bunch shelter below the climb-split gradient threshold, and scores solo breakaway survival (`≥75%` peak lead retained, `≥0.25 s/km` finish margin, `≥10 s` minimum gap, `80 km/h` descent cap) with International Standard Atmosphere altitude air-density lapse.
- **Browser-Native Route Parsing**: Parses uploaded `.gpx`, `.tcx`, and binary `.fit` (`@garmin/fitsdk`) files locally in the browser with `5`-point elevation smoothing and `±25%` gradient clamping—no backend required.

## Quick Start

```sh
# Install dependencies and start the Vite dev server
npm install
npm run dev
```

### Available Scripts

```sh
npm run dev            # start the Vite dev server
npm run build          # typecheck + production build to dist/
npm run preview        # locally preview the production build
npm test               # run the Vitest suite once
npm run test:watch     # run Vitest in watch mode
npm run test:coverage  # run Vitest with coverage
npm run lint           # ESLint
npm run lint:fix       # ESLint with autofix
npm run format         # Prettier --write
npm run typecheck      # tsc, no emit
```

## Credits &amp; References

- **Author**: Ross Wilkinson, Ph.D. — motivated by Wilkinson &amp; Kram (2021), *"Nose-down saddle tilt improves gross efficiency during seated-uphill cycling"*, *European Journal of Applied Physiology*, using Marco Pantani's `37:35` Alpe d'Huez ascent (`13.8 km` at `8.1%`) as the benchmark climb.
- **Cycling Power Model**: Martin, J. C., Milliken, D. L., Cobb, J. E., McFadden, K. L., &amp; Coggan, A. R. (1998). Validation of a mathematical model for road cycling power. [*Journal of Applied Biomechanics*, 14(3), 276–291](https://doi.org/10.1123/jab.14.3.276).
- **Metabolic Energy Equivalent**: Péronnet, F., &amp; Massicotte, D. (1991). Table of nonprotein respiratory quotient: an update. [*Canadian Journal of Sport Sciences*, 16(1), 23–29](https://pubmed.ncbi.nlm.nih.gov/1645211/).
- **Fractional Utilization of VO<sub>2max</sub> (`60–95%`, `85%` default)**: Joyner &amp; Coyle (2008), Lucia et al. (2001, 2003), Mujika &amp; Padilla (2001), Santalla et al. (2012), Coyle et al. (1988), and Péronnet &amp; Thibault (1989).
- **Tour Route &amp; Rider Data**: Stage elevation profiles (`2022–2027`) derived from `cyclingstage.com` GPX data and start-list rider anthropometrics joined with [Wikidata (CC0)](https://www.wikidata.org/); see [`src/tdf/data/README.md`](src/tdf/data/README.md) for data-pipeline notes and caveats.

import { DEFAULT_MAX_ITERATIONS, DEFAULT_TOLERANCE_MS, DEFAULT_V_MAX_MS } from './constants';
import { totalPower } from './power';
import type { EnvironmentParams, RiderPhysicalParams } from './types';

export interface SolveVelocityOptions {
  vMin?: number;
  vMax?: number;
  toleranceMs?: number;
  maxIterations?: number;
}

export interface SolveVelocityResult {
  velocityMs: number;
  /** False only if maxIterations was exhausted without meeting tolerance — shouldn't happen with default options. */
  converged: boolean;
  /** True if targetPowerW was unreachable within [vMin, vMax] (e.g. an extreme descent); velocityMs is then vMax. */
  capped: boolean;
  iterations: number;
}

/**
 * Solves `totalPower(v) === targetPowerW` for ground velocity `v`, via
 * bisection over `[vMin, vMax]`.
 *
 * Why bisection and not Newton-Raphson: totalPower(0) is always 0 (every
 * resistance term is `v ×` something), so f(v) = totalPower(v) -
 * targetPowerW always starts at f(0) <= 0 for any non-negative target —
 * the bracket's low end is trivially valid every time. For climbs and flat
 * ground, totalPower is strictly increasing and unbounded in v (the
 * aerodynamic term is cubic in v), so a single root exists and bisection
 * finds it directly. For descents, gravity's assist term (linear in v)
 * can briefly outweigh the resistance terms at low v — total power can dip
 * before the cubic aerodynamic term takes back over and drives it positive
 * again at higher v. This is an inherited quirk of the underlying power
 * model (the source R app has the same non-monotonic behavior via
 * `uniroot`, which has the identical ambiguity), not something this
 * solver introduces: on a dip, more than one v can satisfy the equation,
 * and bisection — like the source app's `uniroot` — returns *a* valid
 * root, not necessarily the lowest one a freewheeling rider would reach
 * first. Newton-Raphson wouldn't resolve this ambiguity either, and would
 * additionally risk diverging or overshooting into negative v from a bad
 * initial guess near v=0 — so there's no case here where its
 * faster-but-fragile convergence buys anything over deterministic,
 * exhaustively-testable bisection.
 *
 * This single function replaces the source R app's two inconsistent
 * velocity-solving paths (a 10,000-point brute-force grid search in one
 * tab, `uniroot` with a `tryCatch`-to-15 fallback in another).
 */
export function solveGroundVelocity(
  targetPowerW: number,
  env: EnvironmentParams,
  rider: RiderPhysicalParams,
  options: SolveVelocityOptions = {},
): SolveVelocityResult {
  const vMin = options.vMin ?? 0;
  const vMax = options.vMax ?? DEFAULT_V_MAX_MS;
  const toleranceMs = options.toleranceMs ?? DEFAULT_TOLERANCE_MS;
  const maxIterations = options.maxIterations ?? DEFAULT_MAX_ITERATIONS;

  if (targetPowerW <= 0) {
    return { velocityMs: 0, converged: true, capped: false, iterations: 0 };
  }

  const f = (v: number) => totalPower(v, env, rider) - targetPowerW;

  if (f(vMax) < 0) {
    // Target power is unreachable even at vMax (e.g. a descent steep enough
    // that gravity alone exceeds it) — surface this explicitly rather than
    // silently returning vMax as if it were a normal solved answer.
    return { velocityMs: vMax, converged: true, capped: true, iterations: 0 };
  }

  let lo = vMin;
  let hi = vMax;
  let mid = (lo + hi) / 2;
  let converged = false;
  let iterations = 0;

  for (let i = 0; i < maxIterations; i++) {
    mid = (lo + hi) / 2;
    iterations = i + 1;
    const fMid = f(mid);
    if (Math.abs(fMid) < 1e-9 || hi - lo < toleranceMs) {
      converged = true;
      break;
    }
    if (fMid > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return { velocityMs: mid, converged, capped: false, iterations };
}

import { useId, useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import { ElevationTimeGapChart } from '../charts/ElevationTimeGapChart';
import { PowerBreakdownChart } from '../charts/PowerBreakdownChart';
import { StaticBreakdownChart } from '../charts/StaticBreakdownChart';
import { VelocityPowerChart } from '../charts/VelocityPowerChart';
import { ComparisonTable } from '../kpi/ComparisonTable';
import { RouteKpiCards } from '../kpi/RouteKpiCards';
import { solveEquivalence } from '../../physics/equivalence';
import { toRiderPhysicalParams, type RouteSimulationResult } from '../../physics/simulate';
import type { RiderConfig } from '../../physics/types';
import { computeFickCardioEstimate, DEFAULT_FICK_ASSUMPTIONS } from '../../physics/vo2';
import type { Route } from '../../parsers/types';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { Climb } from '../../tdf/tour';

interface SimulationResultsProps {
  rider1: RiderConfig;
  rider2: RiderConfig;
  route: Route;
  result: RouteSimulationResult;
  altitudeAdjustedAirDensity?: boolean;
  climbs?: Climb[];
  rider1Name?: string;
  rider2Name?: string;
}

function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.round(totalSeconds % 60);
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * Full-width simulation feature results: Hero Verdict KPIs, Break-Even Equivalence
 * ("What It Takes to Tie"), synchronized multi-chart telemetry, Implied VO2max &
 * Fick cardiovascular comparison, and detailed metric breakdown table.
 */
export function SimulationResults({
  rider1,
  rider2,
  route,
  result,
  altitudeAdjustedAirDensity = false,
  climbs = [],
  rider1Name,
  rider2Name,
}: SimulationResultsProps) {
  const [powerViewRider, setPowerViewRider] = useState<'rider1' | 'rider2'>('rider1');
  const [hoveredKm, setHoveredKm] = useState<number | null>(null);
  const [vo2FractionPct, setVo2FractionPct] = useState(85);

  const fvo2Id = useId();
  const isSingleSegment = route.points.length <= 2;
  const operatingPoint = result.points.at(-1);

  const equivalence = useMemo(
    () => solveEquivalence(rider1, rider2, route, { altitudeAdjustedAirDensity }),
    [rider1, rider2, route, altitudeAdjustedAirDensity],
  );

  const [fick1, fick2, fickRiders] = useMemo(() => {
    const frac = vo2FractionPct / 100;
    const r1Drivetrain = rider1.aero.drivetrainEfficiencyPct / 100;
    const r2Drivetrain = rider2.aero.drivetrainEfficiencyPct / 100;
    const r1MechW =
      rider1.physiology.metabolicPowerW * rider1.physiology.grossEfficiency * r1Drivetrain;
    const r2MechW =
      rider2.physiology.metabolicPowerW * rider2.physiology.grossEfficiency * r2Drivetrain;

    const est1 = computeFickCardioEstimate(r1MechW, rider1.physiology.riderMassKg, {
      ...DEFAULT_FICK_ASSUMPTIONS,
      grossEfficiency: rider1.physiology.grossEfficiency,
      drivetrainEfficiency: r1Drivetrain,
      fractionalUtilization: frac,
    });
    const est2 = computeFickCardioEstimate(r2MechW, rider2.physiology.riderMassKg, {
      ...DEFAULT_FICK_ASSUMPTIONS,
      grossEfficiency: rider2.physiology.grossEfficiency,
      drivetrainEfficiency: r2Drivetrain,
      fractionalUtilization: frac,
    });
    return [
      est1,
      est2,
      [
        {
          key: 'rider1',
          label: rider1Name ? `Rider 1 · ${rider1Name}` : 'Rider 1',
          accentClass: 'text-rider1',
          massKg: rider1.physiology.riderMassKg,
          gePct: rider1.physiology.grossEfficiency * 100,
          ...est1,
        },
        {
          key: 'rider2',
          label: rider2Name ? `Rider 2 · ${rider2Name}` : 'Rider 2',
          accentClass: 'text-rider2',
          massKg: rider2.physiology.riderMassKg,
          gePct: rider2.physiology.grossEfficiency * 100,
          ...est2,
        },
      ],
    ] as const;
  }, [rider1, rider2, vo2FractionPct, rider1Name, rider2Name]);

  const trailingLabel =
    equivalence.trailingRider === 'rider1'
      ? rider1Name
        ? `Rider 1 (${rider1Name})`
        : 'Rider 1'
      : rider2Name
        ? `Rider 2 (${rider2Name})`
        : 'Rider 2';

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Hero Verdict KPI Bar */}
      <RouteKpiCards
        result={result}
        rider1MassKg={rider1.physiology.riderMassKg}
        rider2MassKg={rider2.physiology.riderMassKg}
        rider1Name={rider1Name}
        rider2Name={rider2Name}
        rider1Vo2={fick1}
        rider2Vo2={fick2}
        vo2FractionPct={vo2FractionPct}
      />

      {/* 2. Break-Even Equivalence Strip ("What It Takes to Tie") */}
      <section
        aria-label="What it takes to tie"
        className="card bg-surface p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-accent-ink" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-fg">What It Takes to Tie</h3>
          </div>
          <p className="text-xs tabular-nums text-fg-muted">
            {equivalence.trailingRider === null
              ? 'Dead heat — riders finish together.'
              : `Independent change needed for ${trailingLabel} to match ${formatDuration(equivalence.targetTimeS)}`}
          </p>
        </div>

        {equivalence.trailingRider !== null && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface-alt/60 px-3.5 py-2.5">
              <p className="label-caption">Extra Mechanical Power</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-fg">
                {equivalence.deltaPowerW !== null
                  ? `+${equivalence.deltaPowerW.toFixed(1)} W`
                  : 'Not achievable'}
              </p>
              <p className="text-xs tabular-nums text-fg-muted">
                {equivalence.deltaPowerWkg !== null
                  ? `+${equivalence.deltaPowerWkg.toFixed(2)} W/kg`
                  : 'Exceeds solver limit'}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-alt/60 px-3.5 py-2.5">
              <p className="label-caption">Mass Reduction</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-fg">
                {equivalence.deltaMassKg !== null
                  ? `−${Math.abs(equivalence.deltaMassKg).toFixed(1)} kg`
                  : 'Not achievable'}
              </p>
              <p className="text-xs tabular-nums text-fg-muted">
                {equivalence.deltaMassKg !== null
                  ? 'Holding watts & CdA fixed'
                  : 'Exceeds −25 kg physical bound'}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-alt/60 px-3.5 py-2.5">
              <p className="label-caption">Aerodynamic Drag (CdA)</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-fg">
                {equivalence.deltaCdaM2 !== null
                  ? `−${Math.abs(equivalence.deltaCdaM2).toFixed(3)} m²`
                  : 'Not achievable'}
              </p>
              <p className="text-xs tabular-nums text-fg-muted">
                {equivalence.deltaCdaPct !== null
                  ? `${equivalence.deltaCdaPct.toFixed(1)}% CdA reduction`
                  : 'Outside [0.15, 0.50] m² aero bound'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 3. Synchronized Telemetry Charts */}
      {isSingleSegment ? (
        operatingPoint && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="card p-4 sm:p-5">
              <h3 className="mb-2 text-base font-semibold text-fg">
                Velocity vs. Mechanical Power Output
              </h3>
              <VelocityPowerChart
                rider1={{
                  label: rider1Name ? `Rider 1 (${rider1Name})` : 'Rider 1',
                  color: CHART_COLORS.rider1,
                  env: { ...rider1.conditions, slopePct: operatingPoint.gradientPct },
                  rider: toRiderPhysicalParams(rider1),
                  operatingVelocityMs: result.rider1.avgVelocityMs,
                  operatingPowerW: result.rider1.mechanicalPowerOutputW,
                }}
                rider2={{
                  label: rider2Name ? `Rider 2 (${rider2Name})` : 'Rider 2',
                  color: CHART_COLORS.rider2,
                  env: { ...rider2.conditions, slopePct: operatingPoint.gradientPct },
                  rider: toRiderPhysicalParams(rider2),
                  operatingVelocityMs: result.rider2.avgVelocityMs,
                  operatingPowerW: result.rider2.mechanicalPowerOutputW,
                }}
              />
            </div>
            <div className="card p-4 sm:p-5">
              <h3 className="mb-2 text-base font-semibold text-fg">Power Breakdown</h3>
              <StaticBreakdownChart
                rider1={{
                  label: 'Rider 1',
                  color: CHART_COLORS.rider1,
                  components: operatingPoint.rider1.powerComponents,
                }}
                rider2={{
                  label: 'Rider 2',
                  color: CHART_COLORS.rider2,
                  components: operatingPoint.rider2.powerComponents,
                }}
              />
            </div>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-6">
          <div className="card p-4 sm:p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-fg">Elevation &amp; Time Gap</h3>
              {climbs.length > 0 && (
                <span className="text-xs text-fg-muted">
                  Circles mark categorized climbs (H = HC, 1–3 = Cat 1–3)
                </span>
              )}
            </div>
            <ElevationTimeGapChart
              points={result.points}
              climbs={climbs}
              hoveredKm={hoveredKm}
              onHoverKm={setHoveredKm}
            />
          </div>

          <div className="card p-4 sm:p-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-semibold text-fg">Localized Power Demands</h3>
              <div className="flex gap-1 text-sm" role="tablist" aria-label="Power breakdown rider">
                {(['rider1', 'rider2'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={powerViewRider === r}
                    onClick={() => setPowerViewRider(r)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      powerViewRider === r
                        ? r === 'rider1'
                          ? 'bg-surface-alt text-rider1'
                          : 'bg-surface-alt text-rider2'
                        : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    {r === 'rider1' ? 'Rider 1' : 'Rider 2'}
                  </button>
                ))}
              </div>
            </div>
            <PowerBreakdownChart
              points={result.points}
              rider={powerViewRider}
              hoveredKm={hoveredKm}
              onHoverKm={setHoveredKm}
            />
          </div>
        </div>
      )}

      {/* 4. Implied VO2max & Fick Cardiovascular Comparison */}
      <section
        aria-labelledby="sim-fick-heading"
        className="card p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-accent-ink">
              Metabolic &amp; Cardiovascular Implication &middot; Fick&rsquo;s Principle
            </p>
            <h3 id="sim-fick-heading" className="mt-1 text-lg font-semibold text-fg">
              Implied VO<sub>2max</sub> &amp; Peak Cardiac Output
            </h3>
          </div>

          <div className="flex flex-col gap-1 sm:w-80">
            <div className="flex items-center justify-between text-xs text-fg-muted">
              <label htmlFor={fvo2Id}>
                Sustained fVO<sub>2max</sub>
              </label>
              <span className="font-semibold tabular-nums text-fg">{vo2FractionPct}%</span>
            </div>
            <input
              id={fvo2Id}
              type="range"
              min={60}
              max={95}
              step={1}
              value={vo2FractionPct}
              onChange={(e) => setVo2FractionPct(Number(e.target.value))}
              className="accent-accent"
            />
            <p className="text-[11px] leading-snug text-fg-subtle">
              ~60&ndash;70% full 4&ndash;5 h stage &middot; ~80&ndash;87% 40&ndash;60 min climb/TT &middot; ~88&ndash;93% 15&ndash;30 min climb
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface-alt/50">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-surface-alt text-left text-fg-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Rider</th>
                <th className="px-3 py-2.5 font-medium">Mechanical Power</th>
                <th className="px-3 py-2.5 font-medium">
                  VO<sub>2max</sub> (rel)
                </th>
                <th className="px-3 py-2.5 font-medium">
                  VO<sub>2max</sub> (abs)
                </th>
                <th className="px-3 py-2.5 font-medium">
                  Peak Q&#775;<sub>max</sub>
                </th>
                <th className="px-3 py-2.5 font-medium">
                  Peak SV<sub>max</sub>
                </th>
              </tr>
            </thead>
            <tbody>
              {fickRiders.map((row) => (
                <tr key={row.key} className="border-t border-border text-fg">
                  <th scope="row" className="px-3 py-2.5 text-left font-medium">
                    <div className={row.accentClass}>{row.label}</div>
                    <div className="text-xs font-normal text-fg-muted">
                      {row.massKg.toFixed(1)} kg &middot; GE {row.gePct.toFixed(1)}%
                    </div>
                  </th>
                  <td className="px-3 py-2.5">
                    <span className="font-semibold">{Math.round(row.mechanicalPowerW)} W</span>{' '}
                    <span className="text-fg-muted">({row.powerWkg.toFixed(2)} W/kg)</span>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-accent-ink">
                    {row.vo2maxRelativeMlKgMin.toFixed(1)} mL/kg/min
                  </td>
                  <td className="px-3 py-2.5">{row.vo2maxAbsoluteLMin.toFixed(2)} L/min</td>
                  <td className="px-3 py-2.5">{row.peakCardiacOutputLMin.toFixed(1)} L/min</td>
                  <td className="px-3 py-2.5">{Math.round(row.peakStrokeVolumeMl)} mL/beat</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
          Derived from each rider&rsquo;s sustained power, gross efficiency, and drivetrain
          efficiency using Fick&rsquo;s Principle (a&ndash;vO<sub>2</sub> diff = 170 mL/L, HR
          <sub>max</sub> = 190 bpm). Adjustable across 60&ndash;95% fVO<sub>2max</sub> (85% default
          for a decisive ~40&ndash;60 min climb or TT, down to ~60&ndash;70% for full 4&ndash;5 h
          stage averages and up to ~88&ndash;93% for shorter 15&ndash;30 min climbs).
        </p>
      </section>

      {/* 5. Detailed Metric Breakdown Table */}
      <ComparisonTable
        result={result}
        rider1Label={rider1Name ? `Rider 1 (${rider1Name})` : 'Rider 1'}
        rider2Label={rider2Name ? `Rider 2 (${rider2Name})` : 'Rider 2'}
        rider1MassKg={rider1.physiology.riderMassKg}
        rider2MassKg={rider2.physiology.riderMassKg}
        rider1Vo2={fick1}
        rider2Vo2={fick2}
      />
    </div>
  );
}

import { useState } from 'react';
import { ElevationTimeGapChart } from '../charts/ElevationTimeGapChart';
import { PowerBreakdownChart } from '../charts/PowerBreakdownChart';
import { StaticBreakdownChart } from '../charts/StaticBreakdownChart';
import { VelocityPowerChart } from '../charts/VelocityPowerChart';
import { ComparisonTable } from '../kpi/ComparisonTable';
import { RouteKpiCards } from '../kpi/RouteKpiCards';
import { toRiderPhysicalParams, type RouteSimulationResult } from '../../physics/simulate';
import type { RiderConfig } from '../../physics/types';
import type { Route } from '../../parsers/types';
import { CHART_COLORS } from '../../styles/chartTheme';

interface SimulationResultsProps {
  rider1: RiderConfig;
  rider2: RiderConfig;
  route: Route;
  result: RouteSimulationResult;
}

/**
 * Always-visible results — no more mode-switching tabs. `route.points.length`
 * decides which chart pair fits the data: a manual/single-segment course
 * (<=2 points) has one operating point per rider, so a velocity-power curve
 * and a side-by-side bar breakdown say more than a two-point line chart
 * would; a real uploaded route (>2 points) has actual terrain variation
 * worth plotting over distance. Either way, the KPI cards and comparison
 * table are identical — both come from the same RouteSimulationResult.
 */
export function SimulationResults({ rider1, rider2, route, result }: SimulationResultsProps) {
  const [powerViewRider, setPowerViewRider] = useState<'rider1' | 'rider2'>('rider1');

  const isSingleSegment = route.points.length <= 2;
  const operatingPoint = result.points.at(-1);

  return (
    <div className="flex flex-col gap-6">
      <RouteKpiCards result={result} />
      <ComparisonTable result={result} rider1Label="Rider 1" rider2Label="Rider 2" />

      {isSingleSegment ? (
        operatingPoint && (
          <>
            <div>
              <h3 className="mb-2 text-base font-semibold text-fg">Velocity vs. Mechanical Power Output</h3>
              <VelocityPowerChart
                rider1={{
                  label: 'Rider 1',
                  color: CHART_COLORS.rider1,
                  env: { ...rider1.conditions, slopePct: operatingPoint.gradientPct },
                  rider: toRiderPhysicalParams(rider1),
                  operatingVelocityMs: result.rider1.avgVelocityMs,
                  operatingPowerW: result.rider1.mechanicalPowerOutputW,
                }}
                rider2={{
                  label: 'Rider 2',
                  color: CHART_COLORS.rider2,
                  env: { ...rider2.conditions, slopePct: operatingPoint.gradientPct },
                  rider: toRiderPhysicalParams(rider2),
                  operatingVelocityMs: result.rider2.avgVelocityMs,
                  operatingPowerW: result.rider2.mechanicalPowerOutputW,
                }}
              />
            </div>
            <div>
              <h3 className="mb-2 text-base font-semibold text-fg">Power Breakdown</h3>
              <StaticBreakdownChart
                rider1={{ label: 'Rider 1', color: CHART_COLORS.rider1, components: operatingPoint.rider1.powerComponents }}
                rider2={{ label: 'Rider 2', color: CHART_COLORS.rider2, components: operatingPoint.rider2.powerComponents }}
              />
            </div>
          </>
        )
      ) : (
        <>
          <div>
            <h3 className="mb-2 text-base font-semibold text-fg">Elevation &amp; Time Gap</h3>
            <ElevationTimeGapChart points={result.points} />
          </div>

          <div>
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
                    className={`rounded-md px-2 py-1 font-semibold ${
                      powerViewRider === r
                        ? r === 'rider1'
                          ? 'bg-surface text-rider1'
                          : 'bg-surface text-rider2'
                        : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    {r === 'rider1' ? 'Rider 1' : 'Rider 2'}
                  </button>
                ))}
              </div>
            </div>
            <PowerBreakdownChart points={result.points} rider={powerViewRider} />
          </div>
        </>
      )}
    </div>
  );
}

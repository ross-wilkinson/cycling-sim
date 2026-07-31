import type { RouteSimulationResult } from '../../physics/simulate';

function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.round(totalSeconds % 60);
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

interface ComparisonTableProps {
  result: RouteSimulationResult;
  rider1Label: string;
  rider2Label: string;
}

/**
 * The detailed row-by-row comparison — one table for both the manual
 * single-segment course and a real uploaded route, since RouteSimulationResult
 * is now the one result shape either way.
 */
export function ComparisonTable({ result, rider1Label, rider2Label }: ComparisonTableProps) {
  const rows: [string, string, string][] = [
    ['Mechanical Crank Power (W)', result.rider1.crankPowerW.toFixed(1), result.rider2.crankPowerW.toFixed(1)],
    [
      'Mechanical Power Output (W)',
      result.rider1.mechanicalPowerOutputW.toFixed(1),
      `${result.rider2.mechanicalPowerOutputW.toFixed(1)} (${result.gains.mechanicalPowerOutputPct >= 0 ? '+' : ''}${result.gains.mechanicalPowerOutputPct.toFixed(2)}%)`,
    ],
    [
      'Avg. Overground Velocity (m/s)',
      result.rider1.avgVelocityMs.toFixed(2),
      `${result.rider2.avgVelocityMs.toFixed(2)} (${result.gains.velocityPct >= 0 ? '+' : ''}${result.gains.velocityPct.toFixed(2)}%)`,
    ],
    [
      'Sustained Rel. VO2 (mL/kg/min)',
      result.rider1.vo2.relativeVO2MlKgMin.toFixed(1),
      result.rider2.vo2.relativeVO2MlKgMin.toFixed(1),
    ],
    [
      'Estimated VO2max, relative (mL/kg/min)',
      result.rider1.vo2.vo2maxRelativeMlKgMin.toFixed(1),
      result.rider2.vo2.vo2maxRelativeMlKgMin.toFixed(1),
    ],
    [
      'Estimated VO2max, absolute (L/min)',
      result.rider1.vo2.vo2maxAbsoluteLMin.toFixed(2),
      result.rider2.vo2.vo2maxAbsoluteLMin.toFixed(2),
    ],
    ['Finishing Time', formatDuration(result.rider1.finishTimeS), formatDuration(result.rider2.finishTimeS)],
    ['Time Saving (Rider 2 vs Rider 1)', '—', formatDuration(Math.abs(result.gains.timeSavingS))],
  ];

  return (
    <div className="card overflow-x-auto p-4">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left">
            <th className="label-caption py-2 pr-4">Metric</th>
            <th className="label-caption py-2 pr-4 text-rider1">{rider1Label}</th>
            <th className="label-caption py-2 text-rider2">{rider2Label}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, v1, v2]) => (
            <tr key={label} className="border-b border-border/60 last:border-0">
              <td className="py-2.5 pr-4 text-fg-muted">{label}</td>
              <td className="py-2.5 pr-4 font-medium text-fg">{v1}</td>
              <td className="py-2.5 font-medium text-fg">{v2}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

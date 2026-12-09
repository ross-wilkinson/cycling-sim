import type { RouteSimulationResult } from '../../physics/simulate';
import type { VO2Profile } from '../../physics/vo2';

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
  rider1MassKg?: number;
  rider2MassKg?: number;
  rider1Vo2?: VO2Profile;
  rider2Vo2?: VO2Profile;
}

/**
 * Detailed side-by-side comparison table with Apple HIG tabular-nums styling.
 */
export function ComparisonTable({
  result,
  rider1Label,
  rider2Label,
  rider1MassKg,
  rider2MassKg,
  rider1Vo2,
  rider2Vo2,
}: ComparisonTableProps) {
  const r1Vo2 = rider1Vo2 ?? result.rider1.vo2;
  const r2Vo2 = rider2Vo2 ?? result.rider2.vo2;
  const r1Wkg =
    rider1MassKg && rider1MassKg > 0
      ? result.rider1.mechanicalPowerOutputW / rider1MassKg
      : null;
  const r2Wkg =
    rider2MassKg && rider2MassKg > 0
      ? result.rider2.mechanicalPowerOutputW / rider2MassKg
      : null;
  const r1WorkKj = (result.rider1.mechanicalPowerOutputW * result.rider1.finishTimeS) / 1000;
  const r2WorkKj = (result.rider2.mechanicalPowerOutputW * result.rider2.finishTimeS) / 1000;

  const rows: [string, string, string][] = [
    [
      'Mechanical Crank Power (W)',
      result.rider1.crankPowerW.toFixed(1),
      result.rider2.crankPowerW.toFixed(1),
    ],
    [
      'Mechanical Power Output (W)',
      result.rider1.mechanicalPowerOutputW.toFixed(1),
      `${result.rider2.mechanicalPowerOutputW.toFixed(1)} (${result.gains.mechanicalPowerOutputPct >= 0 ? '+' : ''}${result.gains.mechanicalPowerOutputPct.toFixed(2)}%)`,
    ],
    ...(r1Wkg !== null && r2Wkg !== null
      ? ([
          ['Mechanical Power-to-Weight (W/kg)', `${r1Wkg.toFixed(2)} W/kg`, `${r2Wkg.toFixed(2)} W/kg`],
        ] as [string, string, string][])
      : []),
    [
      'Avg. Speed (km/h & m/s)',
      `${(result.rider1.avgVelocityMs * 3.6).toFixed(1)} km/h (${result.rider1.avgVelocityMs.toFixed(2)} m/s)`,
      `${(result.rider2.avgVelocityMs * 3.6).toFixed(1)} km/h (${result.rider2.avgVelocityMs.toFixed(2)} m/s, ${result.gains.velocityPct >= 0 ? '+' : ''}${result.gains.velocityPct.toFixed(2)}%)`,
    ],
    ['Mechanical Work (kJ)', `${Math.round(r1WorkKj).toLocaleString('en-US')} kJ`, `${Math.round(r2WorkKj).toLocaleString('en-US')} kJ`],
    [
      'Sustained Rel. VO2 (mL/kg/min)',
      r1Vo2.relativeVO2MlKgMin.toFixed(1),
      r2Vo2.relativeVO2MlKgMin.toFixed(1),
    ],
    [
      'Estimated VO2max, relative (mL/kg/min)',
      r1Vo2.vo2maxRelativeMlKgMin.toFixed(1),
      r2Vo2.vo2maxRelativeMlKgMin.toFixed(1),
    ],
    [
      'Estimated VO2max, absolute (L/min)',
      r1Vo2.vo2maxAbsoluteLMin.toFixed(2),
      r2Vo2.vo2maxAbsoluteLMin.toFixed(2),
    ],
    [
      'Finishing Time',
      formatDuration(result.rider1.finishTimeS),
      formatDuration(result.rider2.finishTimeS),
    ],
    [
      'Time Saving (Rider 2 vs Rider 1)',
      '—',
      formatDuration(Math.abs(result.gains.timeSavingS)),
    ],
  ];

  return (
    <div className="card overflow-x-auto p-4 sm:p-5">
      <h3 className="mb-3 text-base font-semibold text-fg">Head-to-Head Metric Breakdown</h3>
      <table className="w-full border-collapse text-sm tabular-nums">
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

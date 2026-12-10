import type { RouteSimulationResult } from '../../physics/simulate';
import type { VO2Profile } from '../../physics/vo2';

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return '—';
  const rounded = Math.round(Math.max(0, totalSeconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

interface KpiCardProps {
  label: string;
  value: string;
  sub: string;
  accentClassName: string;
  badge?: string;
}

function KpiCard({ label, value, sub, accentClassName, badge }: KpiCardProps) {
  return (
    <div className="card bg-surface-alt/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="label-caption">{label}</p>
        {badge && <span className="text-[11px] font-semibold text-fg-muted">{badge}</span>}
      </div>
      <p className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${accentClassName}`}>
        {value}
      </p>
      <p className="mt-1 text-xs tabular-nums text-fg-muted">{sub}</p>
    </div>
  );
}

interface RouteKpiCardsProps {
  result: RouteSimulationResult;
  rider1MassKg?: number;
  rider2MassKg?: number;
  rider1Name?: string;
  rider2Name?: string;
  rider1Vo2?: VO2Profile;
  rider2Vo2?: VO2Profile;
  vo2FractionPct?: number;
}

/**
 * Hero Verdict KPI cards: finish time, time gap, avg speed, mechanical W & W/kg,
 * total mechanical work (kJ), and relative + absolute VO2max.
 */
export function RouteKpiCards({
  result,
  rider1MassKg,
  rider2MassKg,
  rider1Name,
  rider2Name,
  rider1Vo2,
  rider2Vo2,
  vo2FractionPct,
}: RouteKpiCardsProps) {
  const winnerLabel =
    result.winner === 'tie' ? 'Tie' : result.winner === 'rider1' ? 'Rider 1' : 'Rider 2';
  const winnerAccent = result.winner === 'rider2' ? 'text-rider2' : 'text-rider1';
  const r1Vo2 = rider1Vo2 ?? result.rider1.vo2;
  const r2Vo2 = rider2Vo2 ?? result.rider2.vo2;
  const fracLabel = vo2FractionPct !== undefined ? ` · at ${vo2FractionPct}% fVO2max` : '';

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

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label="Rider 1 Finish"
          badge={rider1Name}
          value={formatDuration(result.rider1.finishTimeS)}
          sub={`${(result.rider1.avgVelocityMs * 3.6).toFixed(1)} km/h · ${Math.round(result.rider1.mechanicalPowerOutputW)} W${r1Wkg !== null ? ` (${r1Wkg.toFixed(2)} W/kg)` : ''} · ${Math.round(r1WorkKj).toLocaleString('en-US')} kJ`}
          accentClassName="text-rider1"
        />
        <KpiCard
          label="Rider 2 Finish"
          badge={rider2Name}
          value={formatDuration(result.rider2.finishTimeS)}
          sub={`${(result.rider2.avgVelocityMs * 3.6).toFixed(1)} km/h · ${Math.round(result.rider2.mechanicalPowerOutputW)} W${r2Wkg !== null ? ` (${r2Wkg.toFixed(2)} W/kg)` : ''} · ${Math.round(r2WorkKj).toLocaleString('en-US')} kJ`}
          accentClassName="text-rider2"
        />
        <KpiCard
          label={`${winnerLabel} Wins By`}
          value={formatDuration(result.marginS)}
          sub={`${(result.totalDistanceM / 1000).toFixed(2)} km route · ${Math.abs(result.gains.velocityPct).toFixed(2)}% speed gap`}
          accentClassName={winnerAccent}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <KpiCard
          label="Rider 1 VO2max"
          value={`${r1Vo2.vo2maxRelativeMlKgMin.toFixed(1)} mL/kg/min`}
          sub={`${r1Vo2.vo2maxAbsoluteLMin.toFixed(2)} L/min absolute${fracLabel}`}
          accentClassName="text-rider1"
        />
        <KpiCard
          label="Rider 2 VO2max"
          value={`${r2Vo2.vo2maxRelativeMlKgMin.toFixed(1)} mL/kg/min`}
          sub={`${r2Vo2.vo2maxAbsoluteLMin.toFixed(2)} L/min absolute${fracLabel}`}
          accentClassName="text-rider2"
        />
      </div>
    </div>
  );
}

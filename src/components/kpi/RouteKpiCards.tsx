import type { RouteSimulationResult } from '../../physics/simulate';

function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.round(totalSeconds % 60);
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

interface KpiCardProps {
  label: string;
  value: string;
  sub: string;
  accentClassName: string;
}

function KpiCard({ label, value, sub, accentClassName }: KpiCardProps) {
  return (
    <div className="rounded-lg border border-border bg-surface-alt p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{label}</p>
      <p className={`mt-1 font-sans text-2xl font-bold ${accentClassName}`}>{value}</p>
      <p className="mt-1 text-xs text-fg-muted">{sub}</p>
    </div>
  );
}

interface RouteKpiCardsProps {
  result: RouteSimulationResult;
}

/**
 * Finish time / winner cards reproduce the source app's value-box row.
 * The VO2max cards are new: the source app only ever surfaced *relative*
 * VO2max, and only buried in the Static Analysis table — here both
 * relative and absolute VO2max are front-and-center for the route
 * head-to-head, directly addressing the "predict each rider's absolute and
 * relative VO2max" objective.
 */
export function RouteKpiCards({ result }: RouteKpiCardsProps) {
  const winnerLabel = result.winner === 'tie' ? 'Tie' : result.winner === 'rider1' ? 'Rider 1' : 'Rider 2';
  const winnerAccent = result.winner === 'rider2' ? 'text-rider2' : 'text-rider1';

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Rider 1 Finish"
          value={formatDuration(result.rider1.finishTimeS)}
          sub={`${(result.rider1.avgVelocityMs * 3.6).toFixed(1)} km/h avg`}
          accentClassName="text-rider1"
        />
        <KpiCard
          label="Rider 2 Finish"
          value={formatDuration(result.rider2.finishTimeS)}
          sub={`${(result.rider2.avgVelocityMs * 3.6).toFixed(1)} km/h avg`}
          accentClassName="text-rider2"
        />
        <KpiCard
          label={`${winnerLabel} Wins By`}
          value={formatDuration(result.marginS)}
          sub={`${(result.totalDistanceM / 1000).toFixed(2)} km route`}
          accentClassName={winnerAccent}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard
          label="Rider 1 VO2max"
          value={`${result.rider1.vo2.vo2maxRelativeMlKgMin.toFixed(1)} mL/kg/min`}
          sub={`${result.rider1.vo2.vo2maxAbsoluteLMin.toFixed(2)} L/min absolute`}
          accentClassName="text-rider1"
        />
        <KpiCard
          label="Rider 2 VO2max"
          value={`${result.rider2.vo2.vo2maxRelativeMlKgMin.toFixed(1)} mL/kg/min`}
          sub={`${result.rider2.vo2.vo2maxAbsoluteLMin.toFixed(2)} L/min absolute`}
          accentClassName="text-rider2"
        />
      </div>
    </div>
  );
}

import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { useCourseContext } from '../context/courseContext';
import { CHART_COLORS } from '../styles/chartTheme';
import { DEFAULT_ARCHETYPE_SETTINGS, type ArchetypeSettings } from '../tdf/archetypeModel';
import { ARCHETYPE_ORDER, type ArchetypeName } from '../tdf/kmeans';
import { TOUR_YEARS, isTimeTrial, loadTourRiders, loadTourYear, type TourStage, type TourYearId } from '../tdf/tour';
import { computeTour, riderId, type TourRider } from '../tdf/tourResults';

/** Validated (dataviz validate_palette, dark, all pairs) against the app surface #12161f. */
const ARCHETYPE_STYLE: Record<ArchetypeName, { color: string; shape: 'circle' | 'triangle' | 'square'; plural: string }> = {
  Climber: { color: '#0ea5e9', shape: 'circle', plural: 'Climbers' },
  'All-Rounder': { color: '#d97706', shape: 'triangle', plural: 'All-rounders' },
  Rouleur: { color: '#a855f7', shape: 'square', plural: 'Rouleurs' },
};

function formatGap(seconds: number): string {
  if (seconds < 0.5) return 'Fastest';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `+${h}:${String(m).padStart(2, '0')}:${sec}` : `+${m}:${sec}`;
}

function formatTime(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

const fmtMass = (r: TourRider) => `${r.massKg.toFixed(1)} kg${r.massEstimated ? ' (estimated)' : ''}`;
const fmtHeight = (r: TourRider) => `${Math.round(r.heightM * 100)} cm${r.heightEstimated ? ' (estimated)' : ''}`;

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  disabled?: boolean;
}

function Slider({ label, value, min, max, step, format, onChange, disabled }: SliderProps) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 text-sm ${disabled ? 'opacity-40' : ''}`}>
      <div className="flex justify-between text-fg-muted">
        <label htmlFor={id}>{label}</label>
        <span className="tabular-nums text-fg">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-accent"
      />
    </div>
  );
}

interface VariableCardProps {
  title: string;
  why: string;
  lockLabel?: string;
  locked?: boolean;
  onLock?: (locked: boolean) => void;
  children?: React.ReactNode;
}

function VariableCard({ title, why, lockLabel, locked, onLock, children }: VariableCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {lockLabel && onLock && (
          <label className="flex items-center gap-1.5 text-xs text-fg-muted">
            <input type="checkbox" checked={locked} onChange={(e) => onLock(e.target.checked)} className="accent-accent" />
            {lockLabel}
          </label>
        )}
      </div>
      <p className="text-xs leading-relaxed text-fg-muted">{why}</p>
      {children}
    </section>
  );
}

interface MarkerPayload {
  type: ArchetypeName;
  estimated: boolean;
  selected: boolean;
}

/** Marker shape per type; hollow when the rider's mass is estimated rather than on record. */
function RiderMarker(props: { cx?: number; cy?: number; payload?: MarkerPayload }) {
  const { cx = 0, cy = 0, payload } = props;
  if (!payload) return null;
  const { color, shape } = ARCHETYPE_STYLE[payload.type];
  const r = payload.selected ? 7 : 4.5;
  const common = {
    fill: payload.estimated ? 'none' : color,
    stroke: payload.selected ? '#e8ebf1' : color,
    strokeWidth: payload.selected ? 2.5 : 1.5,
  };
  if (shape === 'square') return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={1} {...common} />;
  if (shape === 'triangle')
    return <polygon points={`${cx},${cy - r * 1.15} ${cx + r},${cy + r * 0.85} ${cx - r},${cy + r * 0.85}`} {...common} />;
  return <circle cx={cx} cy={cy} r={r} {...common} />;
}

interface RiderPoint extends MarkerPayload {
  name: string;
  team: string;
  x: number;
  y: number;
  detail: string;
}

function RiderTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: RiderPoint }[] }) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div
      className="rounded-md px-3 py-2 text-xs leading-relaxed"
      style={{ background: CHART_COLORS.tooltipBg, border: `1px solid ${CHART_COLORS.tooltipBorder}`, color: '#e8ebf1' }}
    >
      <div className="font-semibold">{p.name}</div>
      <div style={{ color: CHART_COLORS.axis }}>
        {p.team} &middot; {p.type}
      </div>
      <div>{p.detail}</div>
    </div>
  );
}

const tooltipStyle = { background: CHART_COLORS.tooltipBg, border: `1px solid ${CHART_COLORS.tooltipBorder}`, fontSize: 12 };

function TypeLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
      {ARCHETYPE_ORDER.map((name) => (
        <li key={name} className="flex items-center gap-1.5">
          <svg width="14" height="14" aria-hidden="true">
            <RiderMarker cx={7} cy={7} payload={{ type: name, estimated: false, selected: false }} />
          </svg>
          {name}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg width="14" height="14" aria-hidden="true">
          <circle cx={7} cy={7} r={4.5} fill="none" stroke={CHART_COLORS.axis} strokeWidth={1.5} />
        </svg>
        Hollow: mass estimated from height
      </li>
    </ul>
  );
}

function StageProfileChart({ stage }: { stage: TourStage }) {
  const data = useMemo(() => {
    const every = Math.max(1, Math.round(500 / stage.stepM));
    const out: { km: number; m: number }[] = [];
    stage.elevationM.forEach((m, i) => {
      if (i % every === 0 || i === stage.elevationM.length - 1) out.push({ km: Number(((i * stage.stepM) / 1000).toFixed(1)), m });
    });
    return out;
  }, [stage]);
  return (
    <div className="h-44 rounded-lg border border-border bg-surface p-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="km" type="number" domain={[0, 'dataMax']} stroke={CHART_COLORS.axis} tick={{ fontSize: 12 }} unit=" km" />
          <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 12 }} unit=" m" width={64} />
          <Tooltip
            contentStyle={tooltipStyle}
            itemStyle={{ color: '#e8ebf1' }}
            labelFormatter={(km) => `${km} km`}
            formatter={(m) => [`${m} m`, 'Elevation']}
          />
          <Area
            type="monotone"
            dataKey="m"
            stroke={CHART_COLORS.elevationStroke}
            strokeWidth={2}
            fill={CHART_COLORS.elevationFill}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface RiderScatterProps {
  points: Record<ArchetypeName, RiderPoint[]>;
  x: { label: string; unit: string; domain?: [number, number]; ticks?: number[]; decimals?: number };
  y: { label?: string; unit: string; domain?: [number, number]; ticks?: number[]; decimals?: number };
}

function RiderScatter({ points, x, y }: RiderScatterProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} />
        <XAxis
          type="number"
          dataKey="x"
          unit={x.unit}
          domain={x.domain ?? ['auto', 'auto']}
          ticks={x.ticks}
          allowDecimals={x.decimals !== undefined}
          tickFormatter={x.decimals !== undefined ? (v: number) => v.toFixed(x.decimals) : undefined}
          stroke={CHART_COLORS.axis}
          tick={{ fontSize: 12 }}
          label={{ value: x.label, position: 'insideBottom', offset: -14, fill: CHART_COLORS.axis, fontSize: 12 }}
        />
        <YAxis
          type="number"
          dataKey="y"
          unit={y.unit}
          domain={y.domain ?? ['auto', 'auto']}
          ticks={y.ticks}
          allowDecimals={y.decimals !== undefined}
          tickFormatter={y.decimals !== undefined ? (v: number) => v.toFixed(y.decimals) : undefined}
          stroke={CHART_COLORS.axis}
          tick={{ fontSize: 12 }}
          width={64}
          label={y.label ? { value: y.label, angle: -90, position: 'insideLeft', fill: CHART_COLORS.axis, fontSize: 12 } : undefined}
        />
        <Tooltip content={RiderTooltip} cursor={{ stroke: CHART_COLORS.axis, strokeDasharray: '3 3' }} />
        {ARCHETYPE_ORDER.map((n) => (
          <Scatter key={n} name={n} data={points[n]} shape={RiderMarker} isAnimationActive={false} />
        ))}
      </ScatterChart>
    </ResponsiveContainer>
  );
}

const emptyGroups = (): Record<ArchetypeName, RiderPoint[]> => ({ Climber: [], 'All-Rounder': [], Rouleur: [] });

type Loaded = { year: TourYearId; stages: TourStage[]; riders: TourRider[]; startListYear: number };

export function TourModePage() {
  const [year, setYear] = useState<TourYearId>(2025);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [settings, setSettings] = useState<ArchetypeSettings>(DEFAULT_ARCHETYPE_SETTINGS);
  const [inBunch, setInBunch] = useState(true);
  const [bunchPct, setBunchPct] = useState(4);
  const model = useMemo(() => ({ settings, bunch: inBunch ? bunchPct : null }), [settings, inBunch, bunchPct]);
  const deferredModel = useDeferredValue(model);
  const { file } = useCourseContext();
  const set = <K extends keyof ArchetypeSettings>(key: K, value: ArchetypeSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));
  const riderSelectId = useId();

  useEffect(() => {
    let live = true;
    Promise.all([loadTourYear(year), loadTourRiders(year)]).then(([y, r]) => {
      if (live) setLoaded({ year, stages: y.stages, riders: r.riders, startListYear: r.startListYear });
    });
    return () => {
      live = false;
    };
  }, [year]);

  const data = loaded?.year === year ? loaded : null;
  const extraRoutes = useMemo(() => (file.route ? [file.route] : []), [file.route]);
  const outcome = useMemo(
    () => (data ? computeTour(data.stages, data.riders, deferredModel.settings, extraRoutes, deferredModel.bunch) : null),
    [data, deferredModel, extraRoutes],
  );
  const updating = model !== deferredModel;

  const stageCount = data?.stages.length ?? 0;
  const safeStage = Math.min(stageIndex, Math.max(0, stageCount - 1));
  const selectedStage = data?.stages[safeStage] ?? null;
  const stageOutcome = outcome && selectedStage ? outcome.stages[safeStage]! : null;
  const typeOf = (r: TourRider): ArchetypeName => outcome?.classification.type.get(riderId(r)) ?? 'All-Rounder';
  const selectedRider = data?.riders.find((r) => r.name === selectedName) ?? null;
  const selectedIndex = data && selectedRider ? data.riders.indexOf(selectedRider) : -1;

  const gapPoints = emptyGroups();
  const ranking: { rider: TourRider; gapS: number }[] = [];
  if (data && stageOutcome) {
    const best = stageOutcome.timesS[stageOutcome.bestRider]!;
    data.riders.forEach((r, i) => {
      const gapS = stageOutcome.timesS[i]! - best;
      ranking.push({ rider: r, gapS });
      gapPoints[typeOf(r)].push({
        name: r.name,
        team: r.team,
        type: typeOf(r),
        estimated: r.massEstimated,
        selected: r.name === selectedName,
        x: r.massKg,
        y: Number((gapS / 60).toFixed(2)),
        detail: `${fmtHeight(r)}, ${fmtMass(r)}. ${formatGap(gapS)} behind`,
      });
    });
    ranking.sort((a, b) => a.gapS - b.gapS);
  }

  const bodyPoints = emptyGroups();
  const roadPoints = emptyGroups();
  if (data && outcome) {
    for (const r of data.riders) {
      const base = { name: r.name, team: r.team, type: typeOf(r), estimated: r.massEstimated, selected: r.name === selectedName };
      const climb = outcome.classification.climbPct.get(riderId(r))!;
      const flat = outcome.classification.flatPct.get(riderId(r))!;
      const pct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
      bodyPoints[base.type].push({
        ...base,
        x: Number(r.massKg.toFixed(1)),
        y: Math.round(r.heightM * 100),
        detail: `${fmtHeight(r)}, ${fmtMass(r)}`,
      });
      roadPoints[base.type].push({
        ...base,
        x: Number(flat.toFixed(2)),
        y: Number(climb.toFixed(2)),
        detail: `Summit ${pct(climb)}, flat ${pct(flat)} against the median rider`,
      });
    }
  }

  const typeStats =
    data && outcome
      ? ARCHETYPE_ORDER.map((name) => {
          const own = data.riders.filter((r) => typeOf(r) === name);
          const avg = (f: (r: TourRider) => number) => own.reduce((s, r) => s + f(r), 0) / Math.max(1, own.length);
          const masses = own.map((r) => r.massKg).sort((a, b) => a - b);
          return {
            name,
            count: own.length,
            height: avg((r) => r.heightM),
            mass: avg((r) => r.massKg),
            massRange: masses.length ? `${masses[0]!.toFixed(0)}–${masses.at(-1)!.toFixed(0)} kg` : '–',
            estimated: own.filter((r) => r.massEstimated).length,
          };
        })
      : [];

  const measuredMass = data ? data.riders.filter((r) => !r.massEstimated).length : 0;
  /** Whole-percent ticks, symmetric about zero, wide enough for every rider. */
  const pctTicks = (groups: Record<ArchetypeName, RiderPoint[]>, key: 'x' | 'y') => {
    const all = Object.values(groups).flat();
    const span = Math.max(1, Math.ceil(Math.max(0, ...all.map((p) => Math.abs(p[key])))));
    return { domain: [-span, span] as [number, number], ticks: Array.from({ length: 2 * span + 1 }, (_, i) => i - span) };
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8">
      <header className="max-w-3xl">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg">Which riders suit which stage?</h1>
        <p className="text-base leading-relaxed text-fg-muted">
          Pick a Tour de France from 2022 to 2027. Every rider on the start list rides every stage at the same relative
          effort, with their own height and weight. The gaps that open up come from body size and the road, and nothing
          else. Lock any variable to hold it equal for everyone.
        </p>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <aside className="flex flex-col gap-4 lg:w-[340px] lg:shrink-0">
          <VariableCard
            title="Which Tour"
            why="Stage routes come from each year's GPX files. 2027 has no start list yet, so it uses the 2026 riders."
          >
            <div role="group" aria-label="Tour year" className="flex flex-wrap gap-1.5">
              {TOUR_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={y === year}
                  onClick={() => {
                    setYear(y);
                    setStageIndex(0);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-sm tabular-nums transition-colors ${
                    y === year ? 'border-accent bg-accent text-on-accent' : 'border-border text-fg hover:border-accent'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
            <label htmlFor={riderSelectId} className="mt-1 text-xs text-fg-muted">
              Follow a rider
            </label>
            <select
              id={riderSelectId}
              value={selectedRider ? selectedName! : ''}
              onChange={(e) => setSelectedName(e.target.value === '' ? null : e.target.value)}
              className="rounded-md border border-border bg-surface-alt px-2 py-1.5 text-sm text-fg"
            >
              <option value="">Nobody</option>
              {data &&
                [...data.riders]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name} ({r.team})
                    </option>
                  ))}
            </select>
          </VariableCard>

          <VariableCard
            title="The bunch"
            why="In a road race most riders sit in the bunch, out of the wind, so flat roads rarely split them. With this on, everyone rides at the bunch's speed on roads flatter than the threshold. Gaps open only on steeper climbs. Time trials are always ridden alone."
            lockLabel="Ride in the bunch"
            locked={inBunch}
            onLock={setInBunch}
          >
            <Slider
              label="Gaps open on climbs steeper than"
              value={bunchPct}
              min={2}
              max={8}
              step={0.5}
              format={(v) => `${v.toFixed(1)}%`}
              onChange={setBunchPct}
              disabled={!inBunch}
            />
          </VariableCard>

          <VariableCard
            title="Power"
            why="Bigger riders make more power, but not in proportion to their mass. The exponent sets how fast power grows with mass. At 1, every rider has the same W/kg. At 0, every rider has the same watts."
            lockLabel="Same watts for all"
            locked={settings.lockPower}
            onLock={(v) => set('lockPower', v)}
          >
            <Slider
              label="Power of an average-mass rider"
              value={settings.referencePowerWkg}
              min={4.5}
              max={6.5}
              step={0.1}
              format={(v) => `${v.toFixed(1)} W/kg`}
              onChange={(v) => set('referencePowerWkg', v)}
            />
            <Slider
              label="Power-to-mass exponent"
              value={settings.powerMassExponent}
              min={0}
              max={1}
              step={0.05}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set('powerMassExponent', v)}
              disabled={settings.lockPower}
            />
          </VariableCard>

          <VariableCard
            title="Air drag (CdA)"
            why="On a flat road most of a rider's power goes into pushing air. A bigger rider has a bigger frontal area, but it grows more slowly than mass. So big riders get more watts per unit of drag."
            lockLabel="Same CdA for all"
            locked={settings.lockCda}
            onLock={(v) => set('lockCda', v)}
          >
            <Slider
              label="CdA of an average-size rider"
              value={settings.referenceCda}
              min={0.2}
              max={0.4}
              step={0.005}
              format={(v) => `${v.toFixed(3)} m²`}
              onChange={(v) => set('referenceCda', v)}
            />
          </VariableCard>

          <VariableCard
            title="Body mass"
            why="Every kilogram has to be lifted up every climb, so on a steep road speed follows W/kg. On the flat, mass only adds a little rolling resistance."
            lockLabel="Same mass for all"
            locked={settings.lockMass}
            onLock={(v) => set('lockMass', v)}
          >
            <p className="text-xs text-fg-subtle">Locking mass keeps each rider&rsquo;s height, so frontal area still differs.</p>
          </VariableCard>

          <VariableCard title="Bike and tires" why="These are the same for every rider. They shift every time a little but barely change the gaps.">
            <Slider
              label="Bike mass"
              value={settings.bikeMassKg}
              min={6.8}
              max={9}
              step={0.1}
              format={(v) => `${v.toFixed(1)} kg`}
              onChange={(v) => set('bikeMassKg', v)}
            />
            <Slider
              label="Rolling resistance (Crr)"
              value={settings.crr}
              min={0.002}
              max={0.006}
              step={0.0001}
              format={(v) => v.toFixed(4)}
              onChange={(v) => set('crr', v)}
            />
          </VariableCard>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col gap-10" aria-busy={!outcome || updating}>
          {!data || !outcome ? (
            <p className="text-sm text-fg-muted" role="status">
              Loading the {year} Tour&hellip;
            </p>
          ) : (
            <>
              <section aria-labelledby="tour-heading">
                <h2 id="tour-heading" className="mb-1.5 text-lg font-semibold text-fg">
                  The {year} Tour, stage by stage
                </h2>
                <p className="mb-4 text-sm text-fg-muted">
                  A type&rsquo;s gap is its middle rider&rsquo;s time behind the fastest type&rsquo;s middle rider. Pick
                  a stage to see every rider on it.
                  {updating && <span className="ml-2 text-fg-subtle">Updating&hellip;</span>}
                </p>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-surface-alt text-left text-fg-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Stage</th>
                        <th className="px-3 py-2 font-medium">Route</th>
                        {ARCHETYPE_ORDER.map((n) => (
                          <th key={n} className="px-3 py-2 font-medium">
                            {ARCHETYPE_STYLE[n].plural}
                          </th>
                        ))}
                        <th className="px-3 py-2 font-medium">Suits best</th>
                        {selectedRider && <th className="px-3 py-2 font-medium">{selectedRider.name}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.stages, ...extraRoutes].map((item, i) => {
                        const o = outcome.stages[i]!;
                        const best = data.riders[o.bestRider]!;
                        const stage = i < data.stages.length ? (item as TourStage) : null;
                        const active = stage !== null && i === safeStage;
                        const km = stage ? stage.distanceKm : extraRoutes[i - data.stages.length]!.totalDistanceM / 1000;
                        return (
                          <tr key={stage ? `s${stage.stage}` : `u${i}`} className={`border-t border-border ${active ? 'bg-surface-alt' : ''}`}>
                            <th scope="row" className="px-3 py-2 text-left font-medium">
                              {stage ? (
                                <button
                                  type="button"
                                  aria-pressed={active}
                                  aria-label={`Stage ${stage.stage}`}
                                  onClick={() => setStageIndex(i)}
                                  className={`min-w-8 rounded-md border px-2 py-0.5 ${
                                    active ? 'border-accent text-fg' : 'border-border text-fg-muted hover:border-accent'
                                  }`}
                                >
                                  {stage.stage}
                                </button>
                              ) : (
                                <span className="text-fg-muted">Yours</span>
                              )}
                            </th>
                            <td className="px-3 py-2 text-fg">
                              <div className="min-w-44">{stage ? stage.route : (file.fileName ?? 'Your course')}</div>
                              <div className="text-xs text-fg-subtle">
                                {stage
                                  ? `${stage.type} · ${km.toFixed(0)} km · ${stage.climbM.toLocaleString('en-US')} m up`
                                  : `Loaded on the Simulator page · ${km.toFixed(0)} km`}
                              </div>
                            </td>
                            {o.bunchFinish ? (
                              <td colSpan={4} className="px-3 py-2 text-fg-muted">
                                Bunch finish: no climb is steep enough to split the riders
                              </td>
                            ) : (
                              <>
                                {ARCHETYPE_ORDER.map((n) => (
                                  <td key={n} className={`px-3 py-2 ${o.bestType === n ? 'font-semibold text-fg' : 'text-fg-muted'}`}>
                                    {formatGap(o.typeGapS[n])}
                                  </td>
                                ))}
                                <td className="px-3 py-2 text-fg">
                                  <div className="whitespace-nowrap">{best.name}</div>
                                  <div className="text-xs text-fg-subtle">{typeOf(best)}</div>
                                </td>
                              </>
                            )}
                            {selectedRider && (
                              <td className="px-3 py-2 text-fg">
                                {formatGap(o.timesS[selectedIndex]! - o.timesS[o.bestRider]!)}
                                <div className="text-xs text-fg-subtle">
                                  {1 + [...o.timesS].filter((t) => t < o.timesS[selectedIndex]!).length} of {data.riders.length}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {selectedStage && stageOutcome && (
                <section aria-labelledby="stage-heading">
                  <h2 id="stage-heading" className="mb-1.5 text-lg font-semibold text-fg">
                    Stage {selectedStage.stage}: {selectedStage.route}
                  </h2>
                  <p className="mb-4 text-sm text-fg-muted">
                    {selectedStage.distanceKm.toFixed(0)} km with {selectedStage.climbM.toLocaleString('en-US')} m of
                    climbing.{' '}
                    {isTimeTrial(selectedStage)
                      ? 'A time trial, so every rider rides alone.'
                      : inBunch
                        ? `A road stage, so riders shelter in the bunch on anything flatter than ${bunchPct.toFixed(1)}%.`
                        : 'A road stage, but here every rider rides it alone.'}
                    {stageOutcome.bunchFinish && ' No climb is steep enough to split the bunch, so everyone finishes together. In the race, a sprint decides.'}
                    {selectedStage.note && <span className="mt-1 block text-fg-subtle">Note: {selectedStage.note}</span>}
                  </p>
                  <StageProfileChart stage={selectedStage} />

                  <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_240px]">
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-fg">Every rider: time behind the best-suited rider</h3>
                      <TypeLegend />
                      <div className="mt-2 h-80 rounded-lg border border-border bg-surface p-2">
                        <RiderScatter
                          points={gapPoints}
                          x={{ label: 'Body mass (kg)', unit: ' kg', domain: [50, 90], ticks: [50, 60, 70, 80, 90] }}
                          y={{ unit: ' min' }}
                        />
                      </div>
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-fg">Best suited</h3>
                      <ol className="flex flex-col gap-1 text-sm">
                        {ranking.slice(0, 10).map(({ rider, gapS }, k) => (
                          <li key={rider.name} className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-fg">
                              <span className="mr-1.5 tabular-nums text-fg-subtle">{k + 1}.</span>
                              {rider.name}
                              {rider.massEstimated && <span className="text-fg-subtle"> *</span>}
                            </span>
                            <span className="shrink-0 tabular-nums text-fg-muted">{formatGap(gapS)}</span>
                          </li>
                        ))}
                      </ol>
                      <p className="mt-2 text-xs text-fg-subtle">
                        Solo time for the best-suited rider: {formatTime(stageOutcome.timesS[stageOutcome.bestRider]!)}.
                        {ranking.slice(0, 10).some((x) => x.rider.massEstimated) && ' * Mass estimated from height.'}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              <section aria-labelledby="peloton-heading">
                <h2 id="peloton-heading" className="mb-1.5 text-lg font-semibold text-fg">
                  The {data.startListYear} start list
                  {data.startListYear !== year && <span className="font-normal text-fg-muted"> (standing in for {year})</span>}
                </h2>
                <p className="mb-4 text-sm text-fg-muted">
                  {data.riders.length} riders, and {measuredMass} of them have a weight on Wikidata. For the rest, weight
                  is estimated from height and the marker is hollow. Riders are grouped by what their body does on the
                  road, not by size alone. Each one rides a 13.8 km summit finish and 40 km of flat road alone. The right
                  chart plots both times against the median rider, and k-means splits that chart into three groups.
                </p>
                <TypeLegend />
                <div className="mt-2 grid gap-4 lg:grid-cols-2">
                  <figure className="flex h-80 flex-col rounded-lg border border-border bg-surface p-2">
                    <figcaption className="px-2 pt-1 text-xs text-fg-muted">Height and mass</figcaption>
                    <div className="min-h-0 flex-1">
                      <RiderScatter
                        points={bodyPoints}
                        x={{ label: 'Body mass (kg)', unit: ' kg', domain: [50, 90], ticks: [50, 60, 70, 80, 90] }}
                        y={{ unit: ' cm', domain: [160, 200], ticks: [160, 170, 180, 190, 200] }}
                      />
                    </div>
                  </figure>
                  <figure className="flex h-80 flex-col rounded-lg border border-border bg-surface p-2">
                    <figcaption className="px-2 pt-1 text-xs text-fg-muted">
                      Time against the median rider. Lower is faster uphill; further left is faster on the flat.
                    </figcaption>
                    <div className="min-h-0 flex-1">
                      <RiderScatter
                        points={roadPoints}
                        x={{ label: 'Flat, 40 km', unit: '%', ...pctTicks(roadPoints, 'x') }}
                        y={{ label: 'Summit', unit: '%', ...pctTicks(roadPoints, 'y') }}
                      />
                    </div>
                  </figure>
                </div>

                <div className="mt-4 overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-surface-alt text-left text-fg-muted">
                      <tr>
                        {['Type', 'Riders', 'Average height', 'Average mass', 'Mass range', 'Mass estimated'].map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {typeStats.map((t) => (
                        <tr key={t.name} className="border-t border-border text-fg">
                          <th scope="row" className="px-3 py-2 text-left font-medium">
                            {t.name}
                          </th>
                          <td className="px-3 py-2">{t.count}</td>
                          <td className="px-3 py-2">{(t.height * 100).toFixed(0)} cm</td>
                          <td className="px-3 py-2">{t.mass.toFixed(1)} kg</td>
                          <td className="px-3 py-2">{t.massRange}</td>
                          <td className="px-3 py-2">{t.estimated}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-fg-muted">
                <h2 className="mb-2 text-base font-semibold text-fg">What this leaves out</h2>
                <p>
                  This is a model of body size, not a race prediction. Every rider gets the same fitness for their size,
                  which no real start list has. A real flat stage ends in a
                  sprint this model can&rsquo;t see, and the bunch here is a simple rule: shelter below a gradient,
                  none above it. It also ignores tactics, fatigue, pacing, wind and cornering.
                  Descents are capped at 80 km/h. Heights and weights come from Wikidata and can be out of date. What the
                  model does show is the price each body pays on each road when everything else is held equal.
                </p>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

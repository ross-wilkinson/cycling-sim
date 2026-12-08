import { useId, useMemo, useState } from 'react';
import { CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { useCourseContext } from '../context/courseContext';
import { CHART_COLORS } from '../styles/chartTheme';
import {
  DEFAULT_ARCHETYPE_SETTINGS,
  buildArchetypeRiders,
  simulateStage,
  type ArchetypeSettings,
} from '../tdf/archetypeModel';
import { ARCHETYPE_ORDER, clusterPeloton, type ArchetypeName } from '../tdf/kmeans';
import { TOUR_START_LIST_SIZE, samplePeloton } from '../tdf/peloton';
import { STYLIZED_STAGES, type StageProfile } from '../tdf/stages';

/** Validated (dataviz validate_palette, dark, all pairs) against the app surface #12161f. */
const ARCHETYPE_STYLE: Record<ArchetypeName, { color: string; shape: 'circle' | 'triangle' | 'square' }> = {
  Climber: { color: '#0ea5e9', shape: 'circle' },
  'All-Rounder': { color: '#d97706', shape: 'triangle' },
  Rouleur: { color: '#a855f7', shape: 'square' },
};

function formatGap(seconds: number): string {
  if (seconds < 0.5) return 'Fastest';
  const s = Math.round(seconds);
  return `+${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatTime(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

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
  children: React.ReactNode;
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

export function TourModePage() {
  const [seed, setSeed] = useState(2026);
  const [settings, setSettings] = useState<ArchetypeSettings>(DEFAULT_ARCHETYPE_SETTINGS);
  const { file } = useCourseContext();
  const set = <K extends keyof ArchetypeSettings>(key: K, value: ArchetypeSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const peloton = useMemo(() => samplePeloton(seed), [seed]);
  const clustering = useMemo(() => clusterPeloton(peloton), [peloton]);
  const reference = useMemo(
    () => ({
      heightM: peloton.reduce((s, r) => s + r.heightM, 0) / peloton.length,
      massKg: peloton.reduce((s, r) => s + r.massKg, 0) / peloton.length,
    }),
    [peloton],
  );
  const riders = useMemo(
    () => buildArchetypeRiders(clustering.clusters, reference, settings),
    [clustering, reference, settings],
  );

  const stages: StageProfile[] = useMemo(() => {
    if (!file.route) return STYLIZED_STAGES;
    const km = (file.route.totalDistanceM / 1000).toFixed(1);
    return [
      ...STYLIZED_STAGES,
      {
        id: 'uploaded',
        name: file.fileName ?? 'Your course',
        summary: `The ${km} km course loaded on the Simulator page.`,
        airDensityKgM3: 1.15,
        route: file.route,
      },
    ];
  }, [file.route, file.fileName]);

  const results = useMemo(() => stages.map((stage) => simulateStage(stage, riders, settings)), [stages, riders, settings]);

  const scatterData = clustering.clusters.map((c) => ({
    name: c.name,
    points: peloton
      .filter((r) => clustering.assignment.get(r.id) === c.name)
      .map((r) => ({ massKg: Number(r.massKg.toFixed(1)), heightCm: Math.round(r.heightM * 100) })),
  }));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8">
      <header className="max-w-3xl">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg">Which riders suit which stage?</h1>
        <p className="text-base leading-relaxed text-fg-muted">
          I sample a peloton of {TOUR_START_LIST_SIZE} riders and group them into three body types. Then I send each type over three
          kinds of terrain at steady power. Lock any variable to hold it equal for all three. Whatever gap is left comes from the
          variables you didn&rsquo;t lock.
        </p>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <aside className="flex flex-col gap-4 lg:w-[360px] lg:shrink-0">
          <VariableCard
            title="Peloton"
            why="Heights and masses are drawn from one correlated distribution, then split into three groups by k-means. The groups are a convenience: the peloton is a continuum."
          >
            <button
              type="button"
              onClick={() => setSeed((s) => s + 1)}
              className="self-start rounded-md border border-border px-3 py-1.5 text-sm text-fg transition-colors hover:border-accent"
            >
              Draw a new peloton
            </button>
          </VariableCard>

          <VariableCard
            title="Power"
            why="Bigger riders make more power, but not in proportion to their mass. The exponent sets how fast power grows with mass. At 1, every type has the same W/kg. At 0, every type has the same watts."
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
            <p className="text-xs text-fg-subtle">Locking mass keeps each type&rsquo;s height, so frontal area still differs.</p>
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

        <main className="flex min-w-0 flex-1 flex-col gap-8">
          <section aria-labelledby="results-heading">
            <h2 id="results-heading" className="mb-1.5 text-lg font-semibold text-fg">
              Time behind the fastest type
            </h2>
            <p className="mb-4 text-sm text-fg-muted">Each type rides alone at steady power. Finish time is under the gap.</p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface-alt text-left text-fg-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Type</th>
                    {stages.map((stage) => (
                      <th key={stage.id} className="px-3 py-2 font-medium">
                        <div className="text-fg">{stage.name}</div>
                        <div className="text-xs font-normal text-fg-subtle">{stage.summary}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {riders.map((rider) => (
                    <tr key={rider.name} className="border-t border-border">
                      <th scope="row" className="px-3 py-2 text-left font-medium text-fg">
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <span
                            aria-hidden="true"
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: ARCHETYPE_STYLE[rider.name].color }}
                          />
                          {rider.name}
                        </span>
                      </th>
                      {results.map((result) => {
                        const t = result.times.find((x) => x.name === rider.name)!;
                        const fastest = result.fastest === rider.name;
                        return (
                          <td key={result.stageId} className="px-3 py-2 tabular-nums">
                            <div className={fastest ? 'font-semibold text-fg' : 'text-fg'}>{formatGap(t.gapS)}</div>
                            <div className="text-xs text-fg-subtle">{formatTime(t.finishTimeS)}</div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="peloton-heading">
            <h2 id="peloton-heading" className="mb-1.5 text-lg font-semibold text-fg">
              The sampled peloton
            </h2>
            <p className="mb-4 text-sm text-fg-muted">
              {TOUR_START_LIST_SIZE} simulated riders. Heights and masses follow the 2025 Tour start list, using the riders
              whose height and weight are on Wikidata.
            </p>
            <div className="h-80 rounded-lg border border-border bg-surface p-2">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} />
                  <XAxis
                    type="number"
                    dataKey="massKg"
                    name="Mass"
                    unit=" kg"
                    domain={[50, 90]}
                    ticks={[50, 60, 70, 80, 90]}
                    stroke={CHART_COLORS.axis}
                    tick={{ fontSize: 12 }}
                    label={{ value: 'Body mass (kg)', position: 'insideBottom', offset: -14, fill: CHART_COLORS.axis, fontSize: 12 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="heightCm"
                    name="Height"
                    unit=" cm"
                    domain={[160, 200]}
                    ticks={[160, 170, 180, 190, 200]}
                    stroke={CHART_COLORS.axis}
                    tick={{ fontSize: 12 }}
                    width={64}
                  />
                  <Tooltip
                    cursor={{ stroke: CHART_COLORS.axis, strokeDasharray: '3 3' }}
                    contentStyle={{ background: CHART_COLORS.tooltipBg, border: `1px solid ${CHART_COLORS.tooltipBorder}`, fontSize: 12 }}
                    itemStyle={{ color: '#e8ebf1' }}
                  />
                  <Legend
                    verticalAlign="top"
                    height={28}
                    itemSorter={(item) => ARCHETYPE_ORDER.indexOf(item.value as ArchetypeName)}
                    formatter={(value) => <span style={{ color: CHART_COLORS.axis }}>{value}</span>} wrapperStyle={{ fontSize: 12, color: CHART_COLORS.axis }} />
                  {scatterData.map((series) => (
                    <Scatter
                      key={series.name}
                      name={series.name}
                      data={series.points}
                      fill={ARCHETYPE_STYLE[series.name].color}
                      shape={ARCHETYPE_STYLE[series.name].shape}
                      isAnimationActive={false}
                    />
                  ))}
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section aria-labelledby="types-heading">
            <h2 id="types-heading" className="mb-4 text-lg font-semibold text-fg">
              The three types
            </h2>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-surface-alt text-left text-fg-muted">
                  <tr>
                    {['Type', 'Riders', 'Height', 'Mass', 'Power', 'W/kg', 'CdA', 'W per m² CdA'].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {riders.map((rider) => (
                    <tr key={rider.name} className="border-t border-border text-fg">
                      <th scope="row" className="px-3 py-2 text-left font-medium">
                        {rider.name}
                      </th>
                      <td className="px-3 py-2">{clustering.clusters.find((c) => c.name === rider.name)?.riderIds.length}</td>
                      <td className="px-3 py-2">{(rider.heightM * 100).toFixed(0)} cm</td>
                      <td className="px-3 py-2">{rider.massKg.toFixed(1)} kg</td>
                      <td className="px-3 py-2">{rider.mechanicalPowerW.toFixed(0)} W</td>
                      <td className="px-3 py-2">{rider.powerWkg.toFixed(2)}</td>
                      <td className="px-3 py-2">{rider.cda.toFixed(3)}</td>
                      <td className="px-3 py-2">{rider.powerPerCda.toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-fg-muted">
            <h2 className="mb-2 text-base font-semibold text-fg">What this leaves out</h2>
            <p>
              Physics alone doesn&rsquo;t decide a stage. Riders in a bunch shelter from the wind. So a real flat stage
              ends in a sprint of a few hundred meters, which this model can&rsquo;t see. It also ignores tactics,
              fatigue from earlier stages, pacing and wind. What it does show is the cost each body type pays on each
              kind of road when everything else is held equal.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}

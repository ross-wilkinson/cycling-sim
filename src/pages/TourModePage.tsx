import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCourseContext } from '../context/courseContext';
import { CHART_COLORS } from '../styles/chartTheme';
import {
  DEFAULT_ARCHETYPE_SETTINGS,
  buildRider,
  type ArchetypeRider,
  type ArchetypeSettings,
} from '../tdf/archetypeModel';
import { DEFAULT_FICK_ASSUMPTIONS, computeFickCardioEstimate } from '../physics/vo2';
import { ARCHETYPE_ORDER, type ArchetypeName } from '../tdf/kmeans';
import {
  TOUR_YEARS,
  findClimbs,
  isTimeTrial,
  loadTourRiders,
  loadTourYear,
  type Climb,
  type TourStage,
  type TourYearId,
} from '../tdf/tour';
import {
  DEFAULT_BREAKAWAY_RULES,
  findBreakaways,
  MIN_BREAK_MARGIN_S,
  type Breakaway,
  type BreakawayRules,
} from '../tdf/breakaway';
import { computeTour, riderId, type StageOutcome, type TourRider } from '../tdf/tourResults';

/** Validated (dataviz validate_palette, dark, all pairs) against the app surface #12161f. */
const ARCHETYPE_STYLE: Record<
  ArchetypeName,
  { color: string; shape: 'circle' | 'triangle' | 'square'; plural: string }
> = {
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

const fmtMass = (r: TourRider) =>
  `${r.massKg.toFixed(1)} kg${r.massEstimated ? ' (estimated)' : ''}`;
const fmtHeight = (r: TourRider) =>
  `${Math.round(r.heightM * 100)} cm${r.heightEstimated ? ' (estimated)' : ''}`;
const bmi = (r: TourRider) => r.massKg / (r.heightM * r.heightM);

function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

export type AdvantageMode = 'climb' | 'solo' | 'mixed';

export interface PelotonMeans {
  massKg: number;
  powerWkg: number;
  cda: number;
  powerPerCda: number;
  mechanicalPowerW: number;
}

export interface RiderAdvantage {
  metrics: string;
  reason: string;
}

export function explainRiderAdvantage(
  phys: Pick<ArchetypeRider, 'massKg' | 'powerWkg' | 'cda' | 'powerPerCda' | 'mechanicalPowerW'>,
  pelotonMeans: PelotonMeans,
  mode: AdvantageMode,
  settings: Pick<ArchetypeSettings, 'lockMass' | 'lockCda' | 'lockPower'>,
): RiderAdvantage {
  const massStr = `${phys.massKg.toFixed(1)} kg`;
  const wkgStr = `${phys.powerWkg.toFixed(2)} W/kg`;
  const wCdaStr = `${Math.round(phys.powerPerCda)} W/m²`;
  const cdaStr = `CdA ${phys.cda.toFixed(3)} m²`;
  const wattsStr = `${Math.round(phys.mechanicalPowerW)} W`;

  if (settings.lockMass && settings.lockCda) {
    return {
      metrics: `${massStr} · ${wkgStr}`,
      reason: 'All physical traits locked equal',
    };
  }

  if (settings.lockMass && !settings.lockCda) {
    return {
      metrics: `${cdaStr} · ${wCdaStr}`,
      reason:
        phys.cda <= pelotonMeans.cda
          ? 'Smaller frontal area (lower CdA)'
          : 'Larger frontal area (higher CdA)',
    };
  }

  if (settings.lockCda && !settings.lockMass) {
    const metrics = `${massStr} · ${wkgStr} · ${wattsStr}`;
    if (settings.lockPower) {
      return {
        metrics,
        reason:
          mode === 'solo'
            ? 'Lower mass reduces rolling and climb cost'
            : 'Higher W/kg on climbs at equal drag',
      };
    }
    if (mode === 'solo') {
      return {
        metrics,
        reason:
          phys.mechanicalPowerW > pelotonMeans.mechanicalPowerW + 1
            ? 'More absolute watts at equal drag'
            : 'Higher W/kg on climbs at equal drag',
      };
    }
    return {
      metrics,
      reason:
        phys.powerWkg > pelotonMeans.powerWkg + 0.01
          ? 'Higher W/kg on climbs at equal drag'
          : 'More absolute watts at equal drag',
    };
  }

  if (mode === 'climb') {
    const metrics = `${massStr} · ${wkgStr}`;
    if (phys.powerWkg > pelotonMeans.powerWkg + 0.01) {
      return {
        metrics,
        reason:
          phys.massKg < pelotonMeans.massKg - 4
            ? 'Low gravity penalty on steep climbs'
            : 'High W/kg with compact aero drag',
      };
    }
    return {
      metrics,
      reason:
        phys.powerPerCda > pelotonMeans.powerPerCda
          ? 'High W/CdA with equal W/kg'
          : 'Compact aero drag at equal W/kg',
    };
  }

  if (mode === 'solo') {
    const metrics = `${massStr} · ${wCdaStr}`;
    if (settings.lockPower) {
      return {
        metrics,
        reason:
          phys.cda < pelotonMeans.cda
            ? 'Equal watts; smaller CdA cuts wind'
            : 'High W/CdA cuts through wind alone',
      };
    }
    return {
      metrics,
      reason:
        phys.mechanicalPowerW > pelotonMeans.mechanicalPowerW + 15
          ? 'Big absolute watts outpace extra drag'
          : 'High W/CdA cuts through wind alone',
    };
  }

  const metrics = `${massStr} · ${wkgStr} · ${wCdaStr}`;
  if (
    phys.powerWkg >= pelotonMeans.powerWkg - 0.05 &&
    phys.powerPerCda >= pelotonMeans.powerPerCda - 5
  ) {
    return {
      metrics,
      reason: 'Balances climbing W/kg and solo W/CdA',
    };
  }
  return {
    metrics,
    reason:
      phys.powerWkg > pelotonMeans.powerWkg
        ? 'Strong W/kg with low frontal drag'
        : 'High W/CdA with manageable climb mass',
  };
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
  collapsible?: boolean;
  defaultOpen?: boolean;
  summary?: string;
  children?: React.ReactNode;
}

function VariableCard({
  title,
  why,
  lockLabel,
  locked,
  onLock,
  collapsible = false,
  defaultOpen = true,
  summary,
  children,
}: VariableCardProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [bodyOpen, setBodyOpen] = useState(defaultOpen);
  const infoId = useId();
  const bodyId = useId();

  return (
    <section className="flex flex-col gap-2.5 rounded-[20px] border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        {collapsible ? (
          <button
            type="button"
            aria-expanded={bodyOpen}
            aria-controls={bodyId}
            onClick={() => setBodyOpen((o) => !o)}
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md text-left text-sm font-semibold text-fg transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`shrink-0 text-fg-muted transition-transform ${bodyOpen ? 'rotate-180' : ''}`}
            />
            <span className="truncate">{title}</span>
          </button>
        ) : (
          <h3 className="text-sm font-semibold text-fg">{title}</h3>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {lockLabel && onLock && (
            <label className="flex items-center gap-1.5 text-xs text-fg-muted">
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => onLock(e.target.checked)}
                className="accent-accent"
              />
              {lockLabel}
            </label>
          )}
          <button
            type="button"
            aria-expanded={infoOpen}
            aria-controls={infoId}
            aria-label={`About ${title}`}
            title={`About ${title}`}
            onClick={() => setInfoOpen((o) => !o)}
            className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              infoOpen
                ? 'border-accent bg-accent/15 text-accent-ink'
                : 'border-border bg-surface-alt text-fg-muted hover:border-accent/60 hover:text-fg'
            }`}
          >
            ?
          </button>
        </div>
      </div>
      {collapsible && !bodyOpen && summary && (
        <p className="text-xs tabular-nums text-fg-subtle">{summary}</p>
      )}
      {infoOpen && (
        <p
          id={infoId}
          className="rounded-xl bg-surface-alt/70 px-3 py-2 text-xs leading-relaxed text-fg-muted"
        >
          {why}
        </p>
      )}
      {(!collapsible || bodyOpen) && (
        <div id={collapsible ? bodyId : undefined} className="flex flex-col gap-2.5">
          {children}
        </div>
      )}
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
    stroke: payload.selected ? CHART_COLORS.tooltipFg : color,
    strokeWidth: payload.selected ? 2.5 : 1.5,
  };
  if (shape === 'square')
    return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={1} {...common} />;
  if (shape === 'triangle')
    return (
      <polygon
        points={`${cx},${cy - r * 1.15} ${cx + r},${cy + r * 0.85} ${cx - r},${cy + r * 0.85}`}
        {...common}
      />
    );
  return <circle cx={cx} cy={cy} r={r} {...common} />;
}

interface RiderPoint extends MarkerPayload {
  name: string;
  team: string;
  x: number;
  y: number;
  detail: string;
}

function RiderTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: RiderPoint }[];
}) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div
      className="rounded-md px-3 py-2 text-xs leading-relaxed"
      style={{
        background: CHART_COLORS.tooltipBg,
        border: `1px solid ${CHART_COLORS.tooltipBorder}`,
        color: CHART_COLORS.tooltipFg,
      }}
    >
      <div className="font-semibold">{p.name}</div>
      <div style={{ color: CHART_COLORS.axis }}>
        {p.team} &middot; {p.type}
      </div>
      <div>{p.detail}</div>
    </div>
  );
}

const tooltipStyle = {
  background: CHART_COLORS.tooltipBg,
  border: `1px solid ${CHART_COLORS.tooltipBorder}`,
  fontSize: 12,
};

function TypeLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
      {ARCHETYPE_ORDER.map((name) => (
        <li key={name} className="flex items-center gap-1.5">
          <svg width="14" height="14" aria-hidden="true">
            <RiderMarker
              cx={7}
              cy={7}
              payload={{ type: name, estimated: false, selected: false }}
            />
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

/** Climbs worth a marker: HC to category 3. Category 4 rises would crowd hilly stages. */
const MARKED_CATEGORIES = new Set<Climb['category']>(['HC', '1', '2', '3']);

function climbTitle(c: Climb): string {
  const name = c.category === 'HC' ? 'Hors catégorie' : `Category ${c.category}`;
  return `${name}: ${c.lengthKm.toFixed(1)} km at ${c.averageGradientPct.toFixed(1)}%, summit ${c.summitElevationM.toLocaleString('en-US')} m at km ${c.summitKm.toFixed(0)}`;
}

function ClimbMarker(props: { cx?: number; cy?: number; climb: Climb }) {
  const { cx = 0, cy = 0, climb } = props;
  const y = cy - 14;
  return (
    <g>
      <title>{climbTitle(climb)}</title>
      <line x1={cx} x2={cx} y1={cy - 4} y2={y + 9} stroke={CHART_COLORS.axis} strokeWidth={1} />
      <circle
        cx={cx}
        cy={y}
        r={9}
        fill={CHART_COLORS.tooltipBg}
        stroke={CHART_COLORS.elevationStroke}
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill={CHART_COLORS.tooltipFg}
      >
        {climb.category === 'HC' ? 'H' : climb.category}
      </text>
    </g>
  );
}

export function elevationAxisBounds(elevations: number[]): {
  clampBelowZero: boolean;
  domain: [number, number];
  ticks: number[];
} {
  const rawMin = elevations.length ? Math.min(...elevations) : 0;
  const rawMax = elevations.length ? Math.max(...elevations, 1) : 100;
  const clampBelowZero = rawMin >= -5;
  const yMin = clampBelowZero ? 0 : Math.floor(rawMin / 50) * 50;
  const targetTop = rawMax + 20;
  const span = Math.max(1, targetTop - yMin);
  const step = [25, 50, 100, 200, 250, 500].find((s) => span / s <= 5) ?? 500;
  const yMax = Math.ceil(targetTop / step) * step;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax; v += step) ticks.push(v);
  return { clampBelowZero, domain: [yMin, yMax], ticks };
}

function extractHoveredKm(state: {
  activeLabel?: string | number;
  isTooltipActive?: boolean;
}): number | null {
  if (state.isTooltipActive === false) return null;
  if (state.activeLabel === undefined || state.activeLabel === '') return null;
  const km = Number(state.activeLabel);
  return Number.isFinite(km) ? km : null;
}

function StageProfileChart({
  stage,
  breakaway,
  hoveredKm,
  onHoverKm,
}: {
  stage: TourStage;
  breakaway: Breakaway | null;
  hoveredKm: number | null;
  onHoverKm: (km: number | null) => void;
}) {
  const climbs = useMemo(
    () => findClimbs(stage).filter((c) => MARKED_CATEGORIES.has(c.category)),
    [stage],
  );
  const yBounds = useMemo(() => elevationAxisBounds(stage.elevationM), [stage.elevationM]);
  const data = useMemo(() => {
    const every = Math.max(1, Math.round(500 / stage.stepM));
    const out: { km: number; m: number }[] = [];
    stage.elevationM.forEach((rawM, i) => {
      if (i % every === 0 || i === stage.elevationM.length - 1) {
        const m = yBounds.clampBelowZero ? Math.max(0, rawM) : rawM;
        out.push({ km: Number(((i * stage.stepM) / 1000).toFixed(1)), m });
      }
    });
    return out;
  }, [stage, yBounds.clampBelowZero]);
  const breakColor = breakaway ? ARCHETYPE_STYLE[breakaway.type].color : CHART_COLORS.elevationStroke;
  return (
    <figure>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <h3 className="text-sm font-semibold text-fg">
          {isTimeTrial(stage)
            ? 'Stage elevation profile'
            : 'Stage profile & breakaway attack windows'}
        </h3>
        {breakaway && (
          <div
            aria-label="Stage profile legend"
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-fg-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-4 rounded-sm border"
                style={{
                  backgroundColor: `${breakColor}26`,
                  borderColor: `${breakColor}80`,
                }}
              />
              Valid attack window
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-0 border-l-2 border-dashed"
                style={{ borderColor: breakColor }}
              />
              Best attack km ({breakaway.attackKm.toFixed(0)} km)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-full border-[1.5px]"
                style={{
                  backgroundColor: CHART_COLORS.tooltipBg,
                  borderColor: CHART_COLORS.elevationStroke,
                }}
              />
              Categorized climbs
            </span>
          </div>
        )}
      </div>
      <div className="h-48 rounded-[20px] border border-border bg-surface-alt/40 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            syncId="stage-telemetry"
            syncMethod="value"
            onMouseMove={(state) => onHoverKm(extractHoveredKm(state))}
            onMouseLeave={() => onHoverKm(null)}
            margin={{ top: 28, right: 16, bottom: 4, left: 0 }}
          >
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="km"
              type="number"
              domain={[0, 'dataMax']}
              stroke={CHART_COLORS.axis}
              tick={{ fontSize: 12 }}
              unit=" km"
            />
            <YAxis
              stroke={CHART_COLORS.axis}
              tick={{ fontSize: 12 }}
              unit=" m"
              width={64}
              domain={yBounds.domain}
              ticks={yBounds.ticks}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: CHART_COLORS.tooltipFg }}
              labelFormatter={(km) => `${km} km`}
              formatter={(m) => [`${m} m`, 'Elevation']}
            />
            <Area
              type="monotone"
              dataKey="m"
              baseValue={yBounds.domain[0]}
              stroke={CHART_COLORS.elevationStroke}
              strokeWidth={2}
              fill={CHART_COLORS.elevationFill}
              isAnimationActive={false}
            />
            {breakaway?.windows.map(([a, b]) => (
              <ReferenceArea
                key={a}
                x1={a}
                x2={Math.max(b, a + 0.5)}
                fill={ARCHETYPE_STYLE[breakaway.type].color}
                fillOpacity={0.14}
                ifOverflow="visible"
              />
            ))}
            {breakaway && (
              <ReferenceLine
                x={breakaway.attackKm}
                stroke={ARCHETYPE_STYLE[breakaway.type].color}
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            )}
            {hoveredKm !== null && (
              <ReferenceLine
                x={hoveredKm}
                stroke={CHART_COLORS.crosshair}
                strokeOpacity={0.65}
                strokeWidth={1.5}
                strokeDasharray="3 3"
                ifOverflow="extendDomain"
              />
            )}
            {climbs.map((c) => (
              <ReferenceDot
                key={c.summitKm}
                x={Number(c.summitKm.toFixed(1))}
                y={c.summitElevationM}
                ifOverflow="visible"
                shape={(p: { cx?: number; cy?: number }) => (
                  <ClimbMarker cx={p.cx} cy={p.cy} climb={c} />
                )}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {climbs.length > 0 && (
        <figcaption className="mt-1.5 text-xs text-fg-subtle">
          Circles mark climbs: H is hors catégorie, 1 to 3 the category. Categories are estimated
          from each climb&rsquo;s length and gradient with Strava&rsquo;s rule, so they can differ
          from the Tour&rsquo;s own. Hover a circle for the climb.
        </figcaption>
      )}
    </figure>
  );
}

interface RiderScatterProps {
  points: Record<ArchetypeName, RiderPoint[]>;
  x: {
    label: string;
    unit: string;
    domain?: [number, number];
    ticks?: number[];
    decimals?: number;
  };
  y: {
    label?: string;
    unit: string;
    domain?: [number, number];
    ticks?: number[];
    decimals?: number;
  };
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
          tickFormatter={
            x.decimals !== undefined ? (v: number) => v.toFixed(x.decimals) : undefined
          }
          stroke={CHART_COLORS.axis}
          tick={{ fontSize: 12 }}
          label={{
            value: x.label,
            position: 'insideBottom',
            offset: -14,
            fill: CHART_COLORS.axis,
            fontSize: 12,
          }}
        />
        <YAxis
          type="number"
          dataKey="y"
          unit={y.unit}
          domain={y.domain ?? ['auto', 'auto']}
          ticks={y.ticks}
          allowDecimals={y.decimals !== undefined}
          tickFormatter={
            y.decimals !== undefined ? (v: number) => v.toFixed(y.decimals) : undefined
          }
          stroke={CHART_COLORS.axis}
          tick={{ fontSize: 12 }}
          width={64}
          label={
            y.label
              ? {
                  value: y.label,
                  angle: -90,
                  position: 'insideLeft',
                  fill: CHART_COLORS.axis,
                  fontSize: 12,
                }
              : undefined
          }
        />
        <Tooltip
          content={RiderTooltip}
          cursor={{ stroke: CHART_COLORS.axis, strokeDasharray: '3 3' }}
        />
        {ARCHETYPE_ORDER.map((n) => (
          <Scatter
            key={n}
            name={n}
            data={points[n]}
            shape={RiderMarker}
            isAnimationActive={false}
          />
        ))}
      </ScatterChart>
    </ResponsiveContainer>
  );
}

/** Where a breakaway survives on a stage, with a bar scaled to the Tour's biggest margin. */
function BreakawayCell({
  breakaway,
  maxMarginS,
}: {
  breakaway: Breakaway | null;
  maxMarginS: number;
}) {
  if (!breakaway)
    return (
      <span className="text-fg-subtle" aria-label="No break survives">
        &ndash;
      </span>
    );
  const style = ARCHETYPE_STYLE[breakaway.type];
  return (
    <div className="min-w-28">
      <div className="whitespace-nowrap text-fg">{style.plural}</div>
      <div className="whitespace-nowrap text-xs text-fg-subtle">
        from km {breakaway.attackKm.toFixed(0)} &middot; {formatGap(breakaway.marginS)}
      </div>
      <div
        aria-hidden="true"
        className="mt-1 h-1 rounded-full"
        style={{
          width: `${Math.max(6, (100 * breakaway.marginS) / maxMarginS)}%`,
          background: style.color,
        }}
      />
    </div>
  );
}

/** The best break's lead over the closest chasing group, from the attack to the finish. */
function BreakLeadChart({
  breakaway,
  distanceKm,
  hoveredKm,
  onHoverKm,
}: {
  breakaway: Breakaway;
  distanceKm: number;
  hoveredKm: number | null;
  onHoverKm: (km: number | null) => void;
}) {
  const data = breakaway.lead.map((p) => ({ km: Number(p.km.toFixed(1)), s: Math.round(p.s) }));
  const color = ARCHETYPE_STYLE[breakaway.type].color;
  return (
    <figure className="mt-4">
      <h3 className="mb-2 text-sm font-semibold text-fg">
        Breakaway lead over the closest chasing group
      </h3>
      <div className="h-32 rounded-2xl border border-border bg-surface-alt/40 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            syncId="stage-telemetry"
            syncMethod="value"
            onMouseMove={(state) => onHoverKm(extractHoveredKm(state))}
            onMouseLeave={() => onHoverKm(null)}
            margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
          >
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="km"
              type="number"
              domain={[0, distanceKm]}
              stroke={CHART_COLORS.axis}
              tick={{ fontSize: 12 }}
              unit=" km"
            />
            <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 12 }} unit=" s" width={64} />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: CHART_COLORS.tooltipFg }}
              labelFormatter={(km) => `${km} km`}
              formatter={(v) => [formatGap(Number(v)), 'Lead']}
            />
            {hoveredKm !== null && (
              <ReferenceLine
                x={hoveredKm}
                stroke={CHART_COLORS.crosshair}
                strokeOpacity={0.65}
                strokeWidth={1.5}
                strokeDasharray="3 3"
                ifOverflow="extendDomain"
              />
            )}
            <Line
              type="monotone"
              dataKey="s"
              stroke={color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

interface AloneOrBunchProps {
  bunch: Record<ArchetypeName, number>;
  solo: Record<ArchetypeName, number>;
  breakaway: Breakaway | null;
  inBunch: boolean;
}

/** One stage ridden both ways, and what that means for a break. */
function AloneOrBunch({ bunch, solo, breakaway, inBunch }: AloneOrBunchProps) {
  const name = breakaway ? ARCHETYPE_STYLE[breakaway.type].plural.toLowerCase() : '';
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
      <table className="text-sm tabular-nums">
        <caption className="mb-1 text-left text-xs text-fg-muted">
          Type gaps, ridden two ways
        </caption>
        <thead className="text-left text-fg-muted">
          <tr>
            <th className="py-1 pr-4 font-medium">Type</th>
            <th className="py-1 pr-4 font-medium">In the bunch</th>
            <th className="py-1 font-medium">Alone</th>
          </tr>
        </thead>
        <tbody>
          {ARCHETYPE_ORDER.map((n) => (
            <tr key={n} className="border-t border-border">
              <th scope="row" className="py-1 pr-4 text-left font-normal text-fg">
                {ARCHETYPE_STYLE[n].plural}
              </th>
              <td
                className={`py-1 pr-4 ${bunch[n] < 0.5 ? 'font-semibold text-fg' : 'text-fg-muted'}`}
              >
                {formatGap(bunch[n])}
              </td>
              <td className={`py-1 ${solo[n] < 0.5 ? 'font-semibold text-fg' : 'text-fg-muted'}`}>
                {formatGap(solo[n])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm leading-relaxed text-fg-muted">
        {!inBunch ? (
          'Turn on the bunch to see where a break survives.'
        ) : breakaway ? (
          <>
            A break of {name} survives best from km {breakaway.attackKm.toFixed(0)}, the dashed
            line. Riding alone from there, they finish {formatGap(breakaway.marginS).slice(1)}{' '}
            ahead of the closest chasing group. That is {breakaway.secondsPerKm.toFixed(2)} s for
            every km alone, and {Math.round((100 * breakaway.marginS) / breakaway.peakS)}% of the
            biggest lead they hold on the way. The shading shows every attack point that also
            passes the rules.
          </>
        ) : (
          <>
            No break survives on this stage. Either no type rides faster alone than the bunch, or
            the lead it builds shrinks too much on the climbs before the finish, or it gains too
            little per km.
          </>
        )}
      </p>
    </div>
  );
}

const BREAKAWAY_PRESETS: {
  id: 'strict' | 'standard' | 'permissive';
  label: string;
  rules: BreakawayRules;
}[] = [
  { id: 'strict', label: 'Strict', rules: { keepFraction: 0.85, minSecondsPerKm: 0.4 } },
  { id: 'standard', label: 'Standard', rules: DEFAULT_BREAKAWAY_RULES },
  { id: 'permissive', label: 'Permissive', rules: { keepFraction: 0.5, minSecondsPerKm: 0.1 } },
];

function StageVerdictStrip({
  stage,
  stageOutcome,
  soloOutcome,
  breakaway,
  rules,
  inBunch,
  bunchPct,
}: {
  stage: TourStage;
  stageOutcome: StageOutcome;
  soloOutcome: StageOutcome;
  breakaway: Breakaway | null;
  rules: BreakawayRules;
  inBunch: boolean;
  bunchPct: number;
}) {
  const isTT = isTimeTrial(stage);
  const isRoadBunchFinish = !isTT && inBunch && stageOutcome.bunchFinish;
  const winner = stageOutcome.bestType;
  const winnerStyle = ARCHETYPE_STYLE[winner];
  const otherTypes = ARCHETYPE_ORDER.filter((n) => n !== winner).sort(
    (a, b) => stageOutcome.typeGapS[a] - stageOutcome.typeGapS[b],
  );
  const gapLine = otherTypes
    .map((n) => {
      const gap = stageOutcome.typeGapS[n];
      return gap < 0.5
        ? `Tied with ${ARCHETYPE_STYLE[n].plural}`
        : `${formatGap(gap)} vs ${ARCHETYPE_STYLE[n].plural}`;
    })
    .join(' · ');
  const soloWinner = soloOutcome.bunchFinish
    ? 'All equal'
    : ARCHETYPE_STYLE[soloOutcome.bestType].plural;

  const requiredKeepPct = Math.round(rules.keepFraction * 100);
  const keptPct = breakaway
    ? Math.round((100 * breakaway.marginS) / Math.max(breakaway.peakS, 1e-6))
    : null;
  const breakSurvives = inBunch && !isTT && breakaway !== null;
  const breakBadgeText = isTT
    ? 'Time trial'
    : !inBunch
      ? 'Bunch off'
      : breakSurvives
        ? 'Survives'
        : 'No break';
  const breakBadgeClass = breakSurvives
    ? 'border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/35 dark:text-emerald-300'
    : 'border-border bg-surface text-fg-subtle';

  return (
    <div
      aria-label="Stage verdict summary"
      className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2"
    >
      <div className="flex flex-col justify-between rounded-[20px] border border-border bg-surface-alt/50 px-4 py-3.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
            1 &middot; Rider Type Suited
          </div>
          {isRoadBunchFinish ? (
            <>
              <div className="mt-1.5 flex items-center gap-2 text-sm font-bold text-fg sm:text-base">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-accent"
                />
                <span>Bunch finish (Sprint)</span>
              </div>
              <div className="mt-1 text-xs tabular-nums text-fg-muted">
                No climb exceeds {bunchPct.toFixed(1)}%
              </div>
            </>
          ) : stageOutcome.bunchFinish ? (
            <>
              <div className="mt-1.5 flex items-center gap-2 text-sm font-bold text-fg sm:text-base">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-accent"
                />
                <span>
                  All types equal{' '}
                  <span className="font-normal text-fg-muted">
                    {isTT ? '(time trial)' : '(every rider solo)'}
                  </span>
                </span>
              </div>
              <div className="mt-1 text-xs text-fg-muted">
                Locked settings produce identical stage times
              </div>
            </>
          ) : (
            <>
              <div className="mt-1.5 flex items-center gap-2 text-sm font-bold text-fg sm:text-base">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: winnerStyle.color }}
                />
                <span>
                  {winnerStyle.plural}{' '}
                  <span className="font-normal text-fg-muted">
                    {isTT ? '(time trial)' : inBunch ? '(in the bunch)' : '(every rider solo)'}
                  </span>
                </span>
              </div>
              <div className="mt-1 text-xs tabular-nums text-fg-muted">{gapLine}</div>
            </>
          )}
        </div>
        {!isTT && inBunch && (
          <div className="mt-1.5 text-xs text-fg-subtle">Solo fastest: {soloWinner}</div>
        )}
      </div>

      <div className="flex flex-col justify-between rounded-[20px] border border-border bg-surface-alt/50 px-4 py-3.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
              2 &middot; Breakaway Verdict
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${breakBadgeClass}`}
            >
              {breakBadgeText}
            </span>
          </div>
          {isTT ? (
            <>
              <div className="mt-1.5 text-sm font-bold text-fg sm:text-base">
                Every rider rides solo
              </div>
              <div className="mt-1 text-xs text-fg-muted">
                Breakaways apply only to mass-start road stages.
              </div>
            </>
          ) : !inBunch ? (
            <>
              <div className="mt-1.5 text-sm font-bold text-fg sm:text-base">
                Breakaway test paused
              </div>
              <div className="mt-1 text-xs text-fg-muted">
                Turn on &ldquo;The bunch&rdquo; in the sidebar to test solo attacks.
              </div>
            </>
          ) : breakaway ? (
            <>
              <div className="mt-1.5 flex items-center gap-2 text-sm font-bold text-fg sm:text-base">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: ARCHETYPE_STYLE[breakaway.type].color }}
                />
                <span>
                  {ARCHETYPE_STYLE[breakaway.type].plural} break survives &middot; from km{' '}
                  {breakaway.attackKm.toFixed(0)}
                </span>
              </div>
              <div className="mt-1 text-xs tabular-nums text-fg-muted">
                {formatGap(breakaway.marginS)} at finish &middot;{' '}
                {breakaway.secondsPerKm.toFixed(2)} s/km &middot; keeps {keptPct}% of peak
              </div>
            </>
          ) : (
            <>
              <div className="mt-1.5 text-sm font-bold text-fg sm:text-base">
                No breakaway survives
              </div>
              <div className="mt-1 text-xs text-fg-muted">
                Breaks either get caught on the climbs or earn less than{' '}
                {rules.minSecondsPerKm.toFixed(2)} s/km solo
              </div>
            </>
          )}
        </div>
        {!isTT && inBunch && (
          <div className="mt-1.5 text-xs tabular-nums text-fg-subtle">
            {breakaway ? (
              <>
                &#10003; Holds climbs (&ge;{requiredKeepPct}%) &middot; &#10003; Earns per km (&ge;
                {rules.minSecondsPerKm.toFixed(2)} s/km)
              </>
            ) : (
              <>
                Requires &ge;{requiredKeepPct}% peak kept &middot; &ge;
                {rules.minSecondsPerKm.toFixed(2)} s/km &middot; &ge;{MIN_BREAK_MARGIN_S} s clear
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const emptyGroups = (): Record<ArchetypeName, RiderPoint[]> => ({
  Climber: [],
  'All-Rounder': [],
  Rouleur: [],
});

type Loaded = { year: TourYearId; stages: TourStage[]; riders: TourRider[]; startListYear: number };

export function TourModePage() {
  const [year, setYear] = useState<TourYearId>(2027);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [tableOpen, setTableOpen] = useState(false);
  const [hovered, setHovered] = useState<{ key: string; km: number } | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [settings, setSettings] = useState<ArchetypeSettings>(DEFAULT_ARCHETYPE_SETTINGS);
  const [grossEfficiencyPct, setGrossEfficiencyPct] = useState(23);
  const [vo2FractionPct, setVo2FractionPct] = useState(85);
  const [inBunch, setInBunch] = useState(true);
  const [bunchPct, setBunchPct] = useState(4);
  const [rules, setRules] = useState<BreakawayRules>(DEFAULT_BREAKAWAY_RULES);
  const deferredRules = useDeferredValue(rules);
  const model = useMemo(() => ({ settings, bunchPct }), [settings, bunchPct]);
  const deferredModel = useDeferredValue(model);
  const { file } = useCourseContext();
  const set = <K extends keyof ArchetypeSettings>(key: K, value: ArchetypeSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));
  const riderSelectId = useId();
  const bestCardHeadingId = useId();
  const watchCardHeadingId = useId();

  useEffect(() => {
    let live = true;
    Promise.all([loadTourYear(year), loadTourRiders(year)]).then(([y, r]) => {
      if (live)
        setLoaded({ year, stages: y.stages, riders: r.riders, startListYear: r.startListYear });
    });
    return () => {
      live = false;
    };
  }, [year]);

  const data = loaded?.year === year ? loaded : null;
  const extraRoutes = useMemo(() => (file.route ? [file.route] : []), [file.route]);
  const outcome = useMemo(
    () =>
      data
        ? computeTour(
            data.stages,
            data.riders,
            deferredModel.settings,
            extraRoutes,
            deferredModel.bunchPct,
          )
        : null,
    [data, deferredModel, extraRoutes],
  );
  const updating = model !== deferredModel || rules !== deferredRules;

  const stageCount = data?.stages.length ?? 0;
  const safeStage = Math.min(stageIndex, Math.max(0, stageCount - 1));
  const selectedStage = data?.stages[safeStage] ?? null;
  const shown = outcome ? (inBunch ? outcome.bunch : outcome.solo) : null;
  const stageOutcome = shown && selectedStage ? shown[safeStage]! : null;
  const allBreakaways = useMemo(
    () => (outcome ? findBreakaways(outcome.breakawayInputs, deferredRules) : null),
    [outcome, deferredRules],
  );
  const breakaway = inBunch ? allBreakaways : null;
  const maxMarginS = breakaway
    ? Math.max(1, ...breakaway.slice(0, stageCount).map((k) => k?.marginS ?? 0))
    : 1;
  const stageBreakaway = breakaway && selectedStage ? (breakaway[safeStage] ?? null) : null;
  const stageSummary = useMemo(() => {
    const counts = { Climber: 0, 'All-Rounder': 0, Rouleur: 0, bunch: 0, breakaways: 0 };
    if (!shown || !stageCount) return counts;
    for (let i = 0; i < stageCount; i++) {
      const o = shown[i]!;
      if (o.bunchFinish) counts.bunch += 1;
      else counts[o.bestType] += 1;
      if (breakaway?.[i]) counts.breakaways += 1;
    }
    return counts;
  }, [shown, stageCount, breakaway]);
  const leadingType = useMemo(() => {
    const splitTotal =
      stageSummary.Climber + stageSummary['All-Rounder'] + stageSummary.Rouleur;
    if (splitTotal === 0) return 'All bunch finishes';
    const sorted = [...ARCHETYPE_ORDER].sort((a, b) => stageSummary[b] - stageSummary[a]);
    if (stageSummary[sorted[0]!] === stageSummary[sorted[1]!]) {
      return `${sorted[0]} / ${sorted[1]} tie`;
    }
    return `${ARCHETYPE_STYLE[sorted[0]!].plural} (${stageSummary[sorted[0]!]})`;
  }, [stageSummary]);

  const stageHoverKey = `${year}-${safeStage}`;
  const hoveredKm = hovered?.key === stageHoverKey ? hovered.km : null;
  const setHoveredKm = (km: number | null) =>
    setHovered(km === null ? null : { key: stageHoverKey, km });
  const typeOf = (r: TourRider): ArchetypeName =>
    outcome?.classification.type.get(riderId(r)) ?? 'All-Rounder';
  const selectedRider = data?.riders.find((r) => r.name === selectedName) ?? null;
  const selectedIndex = data && selectedRider ? data.riders.indexOf(selectedRider) : -1;

  const riderPhysics = useMemo(() => {
    if (!data || !outcome) return null;
    const riders = data.riders.map((r) =>
      buildRider('All-Rounder', r.heightM, r.massKg, outcome.reference, deferredModel.settings),
    );
    const n = Math.max(1, riders.length);
    const means: PelotonMeans = {
      massKg: riders.reduce((s, x) => s + x.massKg, 0) / n,
      powerWkg: riders.reduce((s, x) => s + x.powerWkg, 0) / n,
      cda: riders.reduce((s, x) => s + x.cda, 0) / n,
      powerPerCda: riders.reduce((s, x) => s + x.powerPerCda, 0) / n,
      mechanicalPowerW: riders.reduce((s, x) => s + x.mechanicalPowerW, 0) / n,
    };
    return { riders, means };
  }, [data, outcome, deferredModel.settings]);

  const gapPoints = emptyGroups();
  const ranking: { rider: TourRider; index: number; gapS: number }[] = [];
  if (data && stageOutcome) {
    const best = stageOutcome.timesS[stageOutcome.bestRider]!;
    data.riders.forEach((r, i) => {
      const gapS = stageOutcome.timesS[i]! - best;
      ranking.push({ rider: r, index: i, gapS });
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

  const showWatchCard = Boolean(data && selectedStage && inBunch && !isTimeTrial(selectedStage));
  const watchSoloOutcome = outcome && selectedStage ? outcome.solo[safeStage]! : null;
  const watchRanking: { rider: TourRider; index: number; gapS: number }[] = [];
  if (showWatchCard && data && watchSoloOutcome) {
    const candidates = data.riders
      .map((r, i) => ({ rider: r, index: i, timeS: watchSoloOutcome.timesS[i]! }))
      .filter(({ rider }) => !stageBreakaway || typeOf(rider) === stageBreakaway.type);
    candidates.sort((a, b) => a.timeS - b.timeS);
    const bestSolo = candidates[0]?.timeS ?? 0;
    for (const c of candidates.slice(0, 5)) {
      watchRanking.push({ rider: c.rider, index: c.index, gapS: c.timeS - bestSolo });
    }
  }

  const bodyPoints = emptyGroups();
  const roadPoints = emptyGroups();
  if (data && outcome) {
    for (const r of data.riders) {
      const base = {
        name: r.name,
        team: r.team,
        type: typeOf(r),
        estimated: r.massEstimated,
        selected: r.name === selectedName,
      };
      const climb = outcome.classification.climbPct.get(riderId(r))!;
      const flat = outcome.classification.flatPct.get(riderId(r))!;
      const pct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
      bodyPoints[base.type].push({
        ...base,
        x: Number(r.massKg.toFixed(1)),
        y: Math.round(r.heightM * 100),
        detail: `${fmtHeight(r)}, ${fmtMass(r)}, BMI ${bmi(r).toFixed(1)}`,
      });
      roadPoints[base.type].push({
        ...base,
        x: Number(flat.toFixed(2)),
        y: Number(climb.toFixed(2)),
        detail: `Summit ${pct(climb)}, flat ${pct(flat)} against the median rider`,
      });
    }
  }

  const typeStats = useMemo(() => {
    if (!data || !outcome) return [];
    return ARCHETYPE_ORDER.map((name) => {
      const own = data.riders.filter(
        (r) => (outcome.classification.type.get(riderId(r)) ?? 'All-Rounder') === name,
      );
      const avg = (f: (r: TourRider) => number) =>
        own.reduce((s, r) => s + f(r), 0) / Math.max(1, own.length);
      const masses = own.map((r) => r.massKg).sort((a, b) => a - b);
      return {
        name,
        count: own.length,
        height: avg((r) => r.heightM),
        mass: avg((r) => r.massKg),
        bmi: avg(bmi),
        massRange: masses.length
          ? `${masses[0]!.toFixed(0)}–${masses.at(-1)!.toFixed(0)} kg`
          : '–',
        estimated: own.filter((r) => r.massEstimated).length,
      };
    });
  }, [data, outcome]);

  const measuredMass = data ? data.riders.filter((r) => !r.massEstimated).length : 0;

  const fickRows = useMemo(() => {
    if (!data || !outcome || !typeStats.length) return [];
    const pelotonRef = {
      heightM: data.riders.reduce((s, r) => s + r.heightM, 0) / data.riders.length,
      massKg: data.riders.reduce((s, r) => s + r.massKg, 0) / data.riders.length,
    };
    const assumptions = {
      ...DEFAULT_FICK_ASSUMPTIONS,
      grossEfficiency: grossEfficiencyPct / 100,
      fractionalUtilization: vo2FractionPct / 100,
    };
    const rows = typeStats.map((t) => {
      const built = buildRider(t.name, t.height, t.mass, pelotonRef, deferredModel.settings);
      return {
        key: t.name as string,
        label: t.name as string,
        subtitle: `Peloton mean (${t.count} riders)`,
        highlight: false,
        massKg: built.massKg,
        ...computeFickCardioEstimate(built.mechanicalPowerW, built.massKg, assumptions),
      };
    });
    if (selectedRider) {
      const selectedType =
        outcome.classification.type.get(riderId(selectedRider)) ?? 'All-Rounder';
      const built = buildRider(
        selectedType,
        selectedRider.heightM,
        selectedRider.massKg,
        pelotonRef,
        deferredModel.settings,
      );
      rows.unshift({
        key: `selected-${selectedRider.name}`,
        label: selectedRider.name,
        subtitle: `${selectedRider.team} · ${selectedType}`,
        highlight: true,
        massKg: built.massKg,
        ...computeFickCardioEstimate(built.mechanicalPowerW, built.massKg, assumptions),
      });
    }
    return rows;
  }, [data, outcome, typeStats, selectedRider, deferredModel.settings, grossEfficiencyPct, vo2FractionPct]);
  /** Whole-percent ticks, symmetric about zero, wide enough for every rider. */
  const pctTicks = (groups: Record<ArchetypeName, RiderPoint[]>, key: 'x' | 'y') => {
    const all = Object.values(groups).flat();
    const span = Math.max(1, Math.ceil(Math.max(0, ...all.map((p) => Math.abs(p[key])))));
    return {
      domain: [-span, span] as [number, number],
      ticks: Array.from({ length: 2 * span + 1 }, (_, i) => i - span),
    };
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <header className="max-w-3xl">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-accent-ink">
          Tour de France &middot; 2022–2027 &middot; 126 Stages
        </p>
        <h1 className="mb-2.5 text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[40px] sm:leading-[1.08]">
          Which rider type suits each stage &mdash; and when do breakaways survive?
        </h1>
        <p className="text-base leading-relaxed text-fg-muted">
          Every rider on the 2022&ndash;2027 Tour start lists rides all 21 stages at the same
          relative effort, with their own height and mass. For each stage, the model answers two
          questions: which rider type is fastest (in the bunch or alone), and whether a solo
          breakaway can survive the climbs and beat the peloton.
        </p>
      </header>

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
        <aside className="thin-scrollbar flex flex-col gap-3.5 lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-88px)] lg:w-[340px] lg:shrink-0 lg:overflow-y-auto lg:pr-1.5">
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
                  className={`rounded-full border px-3 py-1 text-sm font-semibold tabular-nums transition-colors ${
                    y === year
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-border bg-surface-alt text-fg hover:border-accent'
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
              className="rounded-xl border border-border bg-surface-alt px-3 py-2 text-sm text-fg"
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
            title="Breakaways"
            why="A rider type attacks solo while everyone else rides in the bunch. Stricter rules require the break to hold most of its peak lead over late climbs and earn meaningful time per kilometer solo."
          >
            {(() => {
              const activePreset = BREAKAWAY_PRESETS.find(
                (p) =>
                  Math.abs(p.rules.keepFraction - rules.keepFraction) < 1e-6 &&
                  Math.abs(p.rules.minSecondsPerKm - rules.minSecondsPerKm) < 1e-6,
              );
              return (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-fg-muted">Breakaway strictness</span>
                    {!activePreset && (
                      <span className="font-semibold text-accent-ink">Custom</span>
                    )}
                  </div>
                  <div
                    role="group"
                    aria-label="Breakaway strictness"
                    className={`grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-alt p-1 ${
                      !inBunch ? 'opacity-40' : ''
                    }`}
                  >
                    {BREAKAWAY_PRESETS.map((preset) => {
                      const pressed = activePreset?.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={pressed}
                          disabled={!inBunch}
                          onClick={() => setRules({ ...preset.rules })}
                          className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                            pressed
                              ? 'bg-accent text-on-accent shadow-sm'
                              : 'text-fg-muted hover:text-fg'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs tabular-nums text-fg-subtle">
                    Keep &ge;{Math.round(rules.keepFraction * 100)}% of peak lead &middot; &ge;
                    {rules.minSecondsPerKm.toFixed(2)} s/km solo
                  </p>
                  <details
                    className={`group rounded-xl border border-border bg-surface-alt/40 px-3 py-2 ${
                      !inBunch ? 'opacity-50' : ''
                    }`}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
                      <span>Fine-tune rules</span>
                      <ChevronDown
                        size={14}
                        aria-hidden="true"
                        className="transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <div className="mt-3 flex flex-col gap-3">
                      <Slider
                        label="Peak lead kept to the finish"
                        value={rules.keepFraction}
                        min={0}
                        max={1}
                        step={0.05}
                        format={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) => setRules((r) => ({ ...r, keepFraction: v }))}
                        disabled={!inBunch}
                      />
                      <Slider
                        label="Minimum gain per km solo"
                        value={rules.minSecondsPerKm}
                        min={0}
                        max={1}
                        step={0.05}
                        format={(v) => `${v.toFixed(2)} s/km`}
                        onChange={(v) => setRules((r) => ({ ...r, minSecondsPerKm: v }))}
                        disabled={!inBunch}
                      />
                    </div>
                  </details>
                </>
              );
            })()}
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
            <p className="text-xs text-fg-subtle">
              Locking mass keeps each rider&rsquo;s height, so frontal area still differs.
            </p>
          </VariableCard>

          <VariableCard
            title="Bike and tires"
            why="These are the same for every rider. They shift every time a little but barely change the gaps."
            collapsible
            defaultOpen={false}
            summary={`${settings.bikeMassKg.toFixed(1)} kg · Crr ${settings.crr.toFixed(4)}`}
          >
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

        <main className="flex min-w-0 flex-1 flex-col gap-8" aria-busy={!outcome || updating}>
          {!data || !outcome ? (
            <p className="text-sm text-fg-muted" role="status">
              Loading the {year} Tour&hellip;
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <section
                  aria-label="Tour summary"
                  className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                >
                  <div className="rounded-[20px] border border-border bg-surface px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
                      Tour &amp; Peloton
                    </div>
                    <div className="mt-1 text-base font-bold tabular-nums text-fg">{year} Tour</div>
                    <div className="text-xs text-fg-subtle">
                      {data.riders.length} riders
                      {data.startListYear !== year ? ` (${data.startListYear} list)` : ''}
                    </div>
                  </div>
                  <div className="rounded-[20px] border border-border bg-surface px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
                      Fastest on Most Stages
                    </div>
                    <div className="mt-1 text-base font-bold tabular-nums text-fg">
                      {leadingType}
                    </div>
                    <div className="text-xs tabular-nums text-fg-subtle">
                      {inBunch ? 'in the bunch' : 'solo'} &middot; {stageSummary.Climber}C &middot;{' '}
                      {stageSummary['All-Rounder']}AR &middot; {stageSummary.Rouleur}R
                      {stageSummary.bunch > 0 ? ` · ${stageSummary.bunch} bunch` : ''}
                    </div>
                  </div>
                  <div className="rounded-[20px] border border-border bg-surface px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
                      Race Mode
                    </div>
                    <div className="mt-1 text-base font-bold tabular-nums text-fg">
                      {inBunch ? `Bunch (<${bunchPct.toFixed(1)}%)` : 'Every rider solo'}
                    </div>
                    <div className="text-xs text-fg-subtle">
                      {stageSummary.bunch > 0
                        ? `${stageSummary.bunch} bunch finishes`
                        : 'All stages split riders'}
                    </div>
                  </div>
                  <div className="rounded-[20px] border border-border bg-surface px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
                      Breakaways
                    </div>
                    <div className="mt-1 truncate text-base font-bold tabular-nums text-fg">
                      {inBunch
                        ? `${stageSummary.breakaways} of ${stageCount} survive`
                        : 'Disabled in solo'}
                    </div>
                    <div className="truncate text-xs text-fg-subtle">
                      {inBunch ? 'Stages where a solo break survives' : 'Turn on bunch to test'}
                    </div>
                  </div>
                </section>
                {selectedRider && (
                  <div
                    aria-label="Followed rider"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-fg"
                  >
                    <span className="tabular-nums">
                      <span className="font-semibold text-accent-ink">Following:</span>{' '}
                      <span className="font-semibold text-fg">{selectedRider.name}</span> &middot;{' '}
                      {typeOf(selectedRider)} &middot; {selectedRider.massKg.toFixed(1)} kg
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedName(null)}
                      className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted transition-colors hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {selectedStage && stageOutcome && (
                <section
                  aria-labelledby="stage-heading"
                  className="rounded-[24px] border border-border bg-surface p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-accent-ink">
                        Stage {selectedStage.stage} of {stageCount} &middot; {selectedStage.type}
                        {updating && (
                          <span className="ml-2 font-normal normal-case tracking-normal text-fg-subtle">
                            Updating&hellip;
                          </span>
                        )}
                      </p>
                      <h2
                        id="stage-heading"
                        className="mt-1 text-xl font-bold tracking-tight text-fg sm:text-2xl"
                      >
                        Stage {selectedStage.stage}: {selectedStage.route}
                      </h2>
                    </div>
                    <div className="flex min-w-0 flex-nowrap items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous stage"
                        disabled={safeStage === 0}
                        onClick={() => setStageIndex((i) => Math.max(0, i - 1))}
                        className="btn-secondary shrink-0 whitespace-nowrap !px-2.5 !py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                        Prev
                      </button>
                      <select
                        aria-label="Select stage"
                        value={safeStage}
                        onChange={(e) => setStageIndex(Number(e.target.value))}
                        className="min-w-0 flex-1 max-w-[260px] truncate rounded-full border border-border bg-surface-alt px-3 py-1.5 text-xs font-semibold text-fg"
                      >
                        {data.stages.map((s, idx) => (
                          <option key={s.stage} value={idx}>
                            Stage {s.stage}: {s.route}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Next stage"
                        disabled={safeStage >= stageCount - 1}
                        onClick={() => setStageIndex((i) => Math.min(stageCount - 1, i + 1))}
                        className="btn-secondary shrink-0 whitespace-nowrap !px-2.5 !py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <p className="mb-4 mt-4 text-sm text-fg-muted">
                    {selectedStage.distanceKm.toFixed(0)} km with{' '}
                    {selectedStage.climbM.toLocaleString('en-US')} m of climbing.{' '}
                    {isTimeTrial(selectedStage)
                      ? 'A time trial, so every rider rides alone.'
                      : inBunch
                        ? `A road stage, so riders shelter in the bunch on anything flatter than ${bunchPct.toFixed(1)}%.`
                        : 'A road stage, but here every rider rides it alone.'}
                    {stageOutcome.bunchFinish &&
                      ' No climb is steep enough to split the bunch, so everyone finishes together. In the race, a sprint decides.'}
                    {selectedStage.note && (
                      <span className="mt-1 block text-fg-subtle">Note: {selectedStage.note}</span>
                    )}
                  </p>
                  <StageVerdictStrip
                    stage={selectedStage}
                    stageOutcome={stageOutcome}
                    soloOutcome={outcome.solo[safeStage]!}
                    breakaway={stageBreakaway}
                    rules={deferredRules}
                    inBunch={inBunch}
                    bunchPct={deferredModel.bunchPct}
                  />
                  <StageProfileChart
                    stage={selectedStage}
                    breakaway={stageBreakaway}
                    hoveredKm={hoveredKm}
                    onHoverKm={setHoveredKm}
                  />
                  {stageBreakaway && (
                    <BreakLeadChart
                      breakaway={stageBreakaway}
                      distanceKm={selectedStage.distanceKm}
                      hoveredKm={hoveredKm}
                      onHoverKm={setHoveredKm}
                    />
                  )}
                  {!isTimeTrial(selectedStage) && (
                    <AloneOrBunch
                      bunch={outcome.bunch[safeStage]!.typeGapS}
                      solo={outcome.solo[safeStage]!.typeGapS}
                      breakaway={stageBreakaway}
                      inBunch={inBunch}
                    />
                  )}

                  <div className="mt-6">
                    <h3 className="mb-2 text-sm font-semibold text-fg">
                      Every rider: time behind the best-suited rider
                    </h3>
                    <TypeLegend />
                    <div className="mt-2 h-80 rounded-[20px] border border-border bg-surface-alt/40 p-3">
                      <RiderScatter
                        points={gapPoints}
                        x={{
                          label: 'Body mass (kg)',
                          unit: ' kg',
                          domain: [50, 90],
                          ticks: [50, 60, 70, 80, 90],
                        }}
                        y={{ unit: ' min' }}
                      />
                    </div>

                    {(() => {
                      const activeSettings = deferredModel.settings;
                      const allLocked =
                        activeSettings.lockMass && activeSettings.lockCda;
                      const modeFor = (o: StageOutcome): AdvantageMode =>
                        o.bestType === 'Rouleur'
                          ? 'solo'
                          : o.bestType === 'All-Rounder'
                            ? 'mixed'
                            : 'climb';
                      const bestMode = modeFor(stageOutcome);
                      const bestTop5 = stageOutcome.bunchFinish ? [] : ranking.slice(0, 5);
                      const isTT = isTimeTrial(selectedStage);

                      const bestWhy = (() => {
                        if (stageOutcome.bunchFinish) {
                          return allLocked
                            ? 'Mass and drag are locked equal across all riders.'
                            : `Flats are sheltered (<${deferredModel.bunchPct.toFixed(1)}%) and no climb splits the bunch.`;
                        }
                        if (!isTT && inBunch) {
                          if (activeSettings.lockMass && !activeSettings.lockCda) {
                            return 'Mass is equal, so climbs open gaps via frontal area (CdA).';
                          }
                          if (activeSettings.lockCda) {
                            return `Flats are sheltered (<${deferredModel.bunchPct.toFixed(1)}%) and CdA is equal, so climbs reward W/kg.`;
                          }
                          if (stageOutcome.bestType === 'Climber') {
                            return `Flats are sheltered (<${deferredModel.bunchPct.toFixed(1)}%), so gaps open on climbs where high W/kg wins.`;
                          }
                          if (stageOutcome.bestType === 'All-Rounder') {
                            return `Flats are sheltered (<${deferredModel.bunchPct.toFixed(1)}%), so moderate climbs balance W/kg and CdA.`;
                          }
                          return `Flats are sheltered (<${deferredModel.bunchPct.toFixed(1)}%), and gradients reward sustained power.`;
                        }
                        if (activeSettings.lockMass && !activeSettings.lockCda) {
                          return 'Every rider rides alone at equal mass, so lower CdA decides.';
                        }
                        if (stageOutcome.bestType === 'Climber') {
                          return 'Every rider rides solo, and steep climbing makes W/kg decisive.';
                        }
                        if (stageOutcome.bestType === 'All-Rounder') {
                          return 'Every rider rides solo across varied terrain balancing W/kg and W/CdA.';
                        }
                        return 'Every rider fights the wind alone, favoring high W/CdA and sustained power.';
                      })();

                      const watchMode: AdvantageMode = stageBreakaway
                        ? stageBreakaway.type === 'Rouleur'
                          ? 'solo'
                          : stageBreakaway.type === 'All-Rounder'
                            ? 'mixed'
                            : 'climb'
                        : watchSoloOutcome
                          ? modeFor(watchSoloOutcome)
                          : 'solo';
                      const watchSoloBunch = Boolean(watchSoloOutcome?.bunchFinish);
                      const watchTop5 = watchSoloBunch ? [] : watchRanking;

                      const watchTitle = stageBreakaway
                        ? `${ARCHETYPE_STYLE[stageBreakaway.type].plural} to watch · Top 5`
                        : 'Fastest solo · Top 5';
                      const watchWhy = stageBreakaway
                        ? stageBreakaway.type === 'Rouleur'
                          ? `Strongest solo engines among rouleurs — high W/CdA builds a lead from km ${stageBreakaway.attackKm.toFixed(0)} that survives the climbs.`
                          : stageBreakaway.type === 'All-Rounder'
                            ? `Strongest solo engines among all-rounders — balanced W/CdA and W/kg holds off the bunch from km ${stageBreakaway.attackKm.toFixed(0)}.`
                            : `Strongest solo engines among climbers — high W/kg holds a winning lead over the climbs from km ${stageBreakaway.attackKm.toFixed(0)}.`
                        : 'No solo attack holds off the bunch on this stage, but these 5 riders set the fastest unassisted pace across the full route.';

                      const anyEstimatedInTop5 = [...bestTop5, ...watchTop5].some(
                        (x) => x.rider.massEstimated,
                      );

                      const renderTop5Rows = (
                        rows: { rider: TourRider; index: number; gapS: number }[],
                        mode: AdvantageMode,
                        fastestLabel: string,
                      ) => (
                        <ol className="mt-3 flex flex-col gap-1.5">
                          {rows.map(({ rider, index, gapS }, k) => {
                            const rType = typeOf(rider);
                            const rStyle = ARCHETYPE_STYLE[rType];
                            const selected = rider.name === selectedName;
                            const phys = riderPhysics?.riders[index];
                            const advantage =
                              phys && riderPhysics
                                ? explainRiderAdvantage(
                                    phys,
                                    riderPhysics.means,
                                    mode,
                                    activeSettings,
                                  )
                                : null;
                            return (
                              <li key={rider.name}>
                                <button
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() =>
                                    setSelectedName(selected ? null : rider.name)
                                  }
                                  className={`w-full rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                                    selected
                                      ? 'border-accent/60 bg-accent/15'
                                      : 'border-transparent hover:border-border hover:bg-surface-hover/70'
                                  }`}
                                >
                                  <div className="flex items-baseline justify-between gap-2 text-sm">
                                    <span className="flex min-w-0 items-center gap-2">
                                      <span className="w-4 shrink-0 text-xs font-semibold tabular-nums text-fg-subtle">
                                        {k + 1}.
                                      </span>
                                      <span
                                        aria-hidden="true"
                                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: rStyle.color }}
                                      />
                                      <span className="truncate font-medium text-fg">
                                        {rider.name}
                                        {rider.massEstimated && (
                                          <span className="text-fg-subtle"> *</span>
                                        )}
                                      </span>
                                    </span>
                                    <span
                                      className={`shrink-0 text-xs font-semibold tabular-nums ${
                                        gapS < 0.5 ? 'text-accent-ink' : 'text-fg-muted'
                                      }`}
                                    >
                                      {gapS < 0.5 ? fastestLabel : formatGap(gapS)}
                                    </span>
                                  </div>
                                  {advantage && (
                                    <div className="mt-0.5 pl-8 text-xs tabular-nums text-fg-muted">
                                      <span className="text-fg-subtle">{advantage.metrics}</span>
                                      <span aria-hidden="true"> &middot; </span>
                                      <span>{advantage.reason}</span>
                                    </div>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      );

                      return (
                        <>
                          <div
                            className={`mt-5 grid grid-cols-1 gap-4 ${
                              showWatchCard ? 'md:grid-cols-2' : ''
                            }`}
                          >
                            <section
                              aria-labelledby={bestCardHeadingId}
                              className="rounded-[20px] border border-border bg-surface-alt/40 p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h4
                                  id={bestCardHeadingId}
                                  className="text-sm font-semibold text-fg"
                                >
                                  Best suited &middot; Top 5
                                </h4>
                                {!stageOutcome.bunchFinish && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-muted">
                                    <span
                                      aria-hidden="true"
                                      className="inline-block h-2 w-2 rounded-full"
                                      style={{
                                        backgroundColor:
                                          ARCHETYPE_STYLE[stageOutcome.bestType].color,
                                      }}
                                    />
                                    {ARCHETYPE_STYLE[stageOutcome.bestType].plural}
                                  </span>
                                )}
                              </div>
                              {stageOutcome.bunchFinish ? (
                                <p className="mt-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs leading-relaxed text-fg-muted">
                                  {allLocked
                                    ? `All ${data.riders.length} riders have identical mass, drag, and power under locked settings, so everyone finishes together.`
                                    : !isTT && inBunch
                                      ? `All ${data.riders.length} riders finish together in the bunch (no climb exceeds ${deferredModel.bunchPct.toFixed(1)}%). In the race, a sprint decides.`
                                      : `All ${data.riders.length} riders finish on the exact same time under current settings.`}
                                </p>
                              ) : (
                                <>
                                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                                    {bestWhy}
                                  </p>
                                  {renderTop5Rows(bestTop5, bestMode, 'Fastest')}
                                </>
                              )}
                            </section>

                            {showWatchCard && (
                              <section
                                aria-labelledby={watchCardHeadingId}
                                className="rounded-[20px] border border-border bg-surface-alt/40 p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4
                                    id={watchCardHeadingId}
                                    className="flex items-center gap-2 text-sm font-semibold text-fg"
                                  >
                                    {stageBreakaway && (
                                      <span
                                        aria-hidden="true"
                                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                                        style={{
                                          backgroundColor:
                                            ARCHETYPE_STYLE[stageBreakaway.type].color,
                                        }}
                                      />
                                    )}
                                    <span>{watchTitle}</span>
                                  </h4>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                      stageBreakaway
                                        ? 'border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:border-emerald-400/35 dark:text-emerald-300'
                                        : 'border-border bg-surface text-fg-subtle'
                                    }`}
                                  >
                                    {stageBreakaway
                                      ? `Breakaway from km ${stageBreakaway.attackKm.toFixed(0)}`
                                      : 'No break survives'}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                                  {watchWhy}
                                </p>
                                {watchSoloBunch ? (
                                  <p className="mt-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs leading-relaxed text-fg-muted">
                                    All {data.riders.length} riders post the exact same solo time
                                    under locked settings.
                                  </p>
                                ) : (
                                  renderTop5Rows(watchTop5, watchMode, 'Fastest solo')
                                )}
                              </section>
                            )}
                          </div>

                          <p className="mt-2.5 text-xs text-fg-subtle">
                            Stage time for the best-suited rider:{' '}
                            {formatTime(stageOutcome.timesS[stageOutcome.bestRider]!)}.
                            {anyEstimatedInTop5 && ' * Mass estimated from height.'}
                          </p>
                        </>
                      );
                    })()}
                  </div>
                </section>
              )}

              <section
                aria-labelledby="tour-heading"
                className="rounded-[20px] border border-border bg-surface p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 id="tour-heading" className="text-lg font-semibold text-fg">
                      The {year} Tour, stage by stage
                    </h2>
                    <p className="mt-0.5 text-xs tabular-nums text-fg-muted">
                      All {stageCount} stages &middot; Climbers {stageSummary.Climber} &middot;
                      All-Rounders {stageSummary['All-Rounder']} &middot; Rouleurs{' '}
                      {stageSummary.Rouleur}
                      {stageSummary.bunch > 0 && ` · Bunch ${stageSummary.bunch}`}
                      {extraRoutes.length > 0 && ` · +${extraRoutes.length} custom`}
                      {updating && <span className="ml-2 text-fg-subtle">Updating&hellip;</span>}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-expanded={tableOpen}
                    onClick={() => setTableOpen((open) => !open)}
                    className="btn-secondary shrink-0"
                  >
                    {tableOpen ? (
                      <>
                        Hide stage table
                        <ChevronUp size={15} aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Expand stage table
                        <ChevronDown size={15} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>

                {tableOpen && (
                  <div className="mt-4">
                    <p className="mb-3 text-sm text-fg-muted">
                      A type&rsquo;s gap is its middle rider&rsquo;s time behind the fastest
                      type&rsquo;s middle rider. Click any stage row to inspect it above.
                      {breakaway &&
                        ' Breakaway names the type of rider a break suits, where it should go, and its lead at the finish. The bar compares stages within this Tour.'}
                    </p>
                    <div className="overflow-x-auto rounded-2xl border border-border bg-surface-alt/30">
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
                            {breakaway && <th className="px-3 py-2 font-medium">Breakaway</th>}
                            {selectedRider && (
                              <th className="whitespace-nowrap px-3 py-2 font-medium">
                                {selectedRider.name}
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {[...data.stages, ...extraRoutes].map((item, i) => {
                            const o = shown![i]!;
                            const stage = i < data.stages.length ? (item as TourStage) : null;
                            const active = stage !== null && i === safeStage;
                            const km = stage
                              ? stage.distanceKm
                              : extraRoutes[i - data.stages.length]!.totalDistanceM / 1000;
                            return (
                              <tr
                                key={stage ? `s${stage.stage}` : `u${i}`}
                                onClick={stage ? () => setStageIndex(i) : undefined}
                                className={`border-t border-border transition-colors ${
                                  active
                                    ? 'bg-accent/12'
                                    : stage
                                      ? 'cursor-pointer hover:bg-surface-hover/70'
                                      : ''
                                }`}
                              >
                                <th scope="row" className="px-3 py-2 text-left font-medium">
                                  {stage ? (
                                    <button
                                      type="button"
                                      aria-pressed={active}
                                      aria-label={`Stage ${stage.stage}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setStageIndex(i);
                                      }}
                                      className={`min-w-8 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                                        active
                                          ? 'border-accent bg-accent text-on-accent'
                                          : 'border-border bg-surface-alt text-fg-muted hover:border-accent hover:text-fg'
                                      }`}
                                    >
                                      {stage.stage}
                                    </button>
                                  ) : (
                                    <span className="text-fg-muted">Yours</span>
                                  )}
                                </th>
                                <td className="px-3 py-2 text-fg">
                                  <div className="min-w-40">
                                    {stage ? stage.route : (file.fileName ?? 'Your course')}
                                  </div>
                                  <div className="text-xs text-fg-subtle">
                                    {stage
                                      ? `${stage.type} · ${km.toFixed(0)} km · ${stage.climbM.toLocaleString('en-US')} m up`
                                      : `Loaded on the Simulator page · ${km.toFixed(0)} km`}
                                  </div>
                                </td>
                                {o.bunchFinish ? (
                                  <td colSpan={3} className="px-3 py-2 text-fg-muted">
                                    Bunch finish: no climb is steep enough to split the riders
                                  </td>
                                ) : (
                                  <>
                                    {ARCHETYPE_ORDER.map((n) => (
                                      <td
                                        key={n}
                                        className={`px-3 py-2 ${o.bestType === n ? 'font-semibold text-fg' : 'text-fg-muted'}`}
                                      >
                                        {formatGap(o.typeGapS[n])}
                                      </td>
                                    ))}
                                  </>
                                )}
                                {breakaway && (
                                  <td className="px-3 py-2">
                                    <BreakawayCell
                                      breakaway={breakaway[i] ?? null}
                                      maxMarginS={maxMarginS}
                                    />
                                  </td>
                                )}
                                {selectedRider && (
                                  <td className="whitespace-nowrap px-3 py-2 text-fg">
                                    {formatGap(o.timesS[selectedIndex]! - o.timesS[o.bestRider]!)}
                                    <div className="text-xs text-fg-subtle">
                                      {ordinal(
                                        1 +
                                          [...o.timesS].filter((t) => t < o.timesS[selectedIndex]!)
                                            .length,
                                      )}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>

              <section aria-labelledby="peloton-heading">
                <h2 id="peloton-heading" className="mb-1.5 text-lg font-semibold text-fg">
                  The {data.startListYear} start list
                  {data.startListYear !== year && (
                    <span className="font-normal text-fg-muted"> (standing in for {year})</span>
                  )}
                </h2>
                <p className="mb-4 text-sm text-fg-muted">
                  {data.riders.length} riders, and {measuredMass} of them have a weight on Wikidata.
                  For the rest, weight is estimated from height and the marker is hollow. Riders are
                  grouped by what their body does on the road, not by size alone. Each one rides a
                  13.8 km summit finish and 40 km of flat road alone. The right chart plots both
                  times against the median rider, and k-means splits that chart into three groups.
                </p>
                <TypeLegend />
                <div className="mt-2 grid gap-4 lg:grid-cols-2">
                  <figure className="flex h-80 flex-col rounded-[20px] border border-border bg-surface p-3">
                    <figcaption className="px-2 pt-1 text-xs text-fg-muted">
                      Height and mass
                    </figcaption>
                    <div className="min-h-0 flex-1">
                      <RiderScatter
                        points={bodyPoints}
                        x={{
                          label: 'Body mass (kg)',
                          unit: ' kg',
                          domain: [50, 90],
                          ticks: [50, 60, 70, 80, 90],
                        }}
                        y={{ unit: ' cm', domain: [160, 200], ticks: [160, 170, 180, 190, 200] }}
                      />
                    </div>
                  </figure>
                  <figure className="flex h-80 flex-col rounded-[20px] border border-border bg-surface p-3">
                    <figcaption className="px-2 pt-1 text-xs text-fg-muted">
                      Time against the median rider. Lower is faster uphill; further left is faster
                      on the flat.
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

                <div className="mt-4 overflow-x-auto rounded-[20px] border border-border bg-surface">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-surface-alt text-left text-fg-muted">
                      <tr>
                        {[
                          'Type',
                          'Riders',
                          'Average height',
                          'Average mass',
                          'Average BMI',
                          'Mass range',
                          'Mass estimated',
                        ].map((h) => (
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
                          <td className="px-3 py-2">{t.bmi.toFixed(1)}</td>
                          <td className="px-3 py-2">{t.massRange}</td>
                          <td className="px-3 py-2">{t.estimated}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                aria-labelledby="vo2-fick-heading"
                className="rounded-[20px] border border-border bg-surface p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-accent-ink">
                      Metabolic &amp; Cardiovascular Implication &middot; Fick&rsquo;s Principle
                    </p>
                    <h2 id="vo2-fick-heading" className="mt-1 text-lg font-semibold text-fg">
                      Implied VO<sub>2max</sub> and peak cardiac output
                    </h2>
                  </div>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                  Sustaining your selected power output sets a minimum oxygen cost. Pairing gross
                  cycling efficiency and fractional utilization (85% default, adjustable 60&ndash;95%
                  from full 4&ndash;5 h stages to short 15&ndash;30 min climbs) with Fick&rsquo;s
                  Principle (VO<sub>2max</sub> = HR<sub>max</sub> &times; SV<sub>max</sub> &times;
                  a&ndash;vO<sub>2</sub> diff<sub>max</sub>) shows the aerobic ceiling and peak
                  cardiac output each rider category
                  {selectedRider ? ` and ${selectedRider.name}` : ''} would need.
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Slider
                    label="Gross cycling efficiency"
                    value={grossEfficiencyPct}
                    min={21}
                    max={25}
                    step={0.5}
                    format={(v) => `${v.toFixed(1)}%`}
                    onChange={setGrossEfficiencyPct}
                  />
                  <div>
                    <Slider
                      label="Sustained fraction of VO2max"
                      value={vo2FractionPct}
                      min={60}
                      max={95}
                      step={1}
                      format={(v) => `${v}%`}
                      onChange={setVo2FractionPct}
                    />
                    <p className="mt-1 text-[11px] leading-snug text-fg-subtle">
                      ~60&ndash;70% full 4&ndash;5 h stage &middot; ~80&ndash;87% 40&ndash;60 min climb/TT &middot; ~88&ndash;93% 15&ndash;30 min climb
                    </p>
                  </div>
                </div>

                <p
                  data-testid="fick-clamp-note"
                  className="mt-3 rounded-xl border border-border bg-surface-alt/60 px-3 py-2 text-xs leading-relaxed text-fg-muted"
                >
                  <span className="font-medium text-fg">Fixed across rows:</span> GE ={' '}
                  {grossEfficiencyPct.toFixed(1)}%, fVO<sub>2</sub> = {vo2FractionPct}%,
                  a&ndash;vO<sub>2</sub> diff = 170 mL/L, HR<sub>max</sub> = 190 bpm.{' '}
                  <span className="font-medium text-fg">Sidebar scaling:</span>{' '}
                  {(() => {
                    const { lockMass, lockPower, powerMassExponent } = deferredModel.settings;
                    if (lockMass) {
                      return (
                        <>
                          Same mass for all &mdash; mass, watts, W/kg, VO<sub>2max</sub>,{' '}
                          Q&#775;<sub>max</sub>, and SV<sub>max</sub> are all clamped equal across
                          rows.
                        </>
                      );
                    }
                    if (lockPower || Math.abs(powerMassExponent) < 1e-6) {
                      return (
                        <>
                          {lockPower ? 'Same watts for all' : 'b = 0.00'} &mdash; watts are
                          clamped, so absolute VO<sub>2max</sub>, Q&#775;<sub>max</sub>, and SV
                          <sub>max</sub> are equal across rows while relative VO<sub>2max</sub>{' '}
                          varies as 1/mass.
                        </>
                      );
                    }
                    if (Math.abs(powerMassExponent - 1) < 1e-6) {
                      return (
                        <>
                          b = 1.00 &mdash; W/kg is clamped, so relative VO<sub>2max</sub> is equal
                          across rows while absolute VO<sub>2max</sub>, Q&#775;<sub>max</sub>, and
                          SV<sub>max</sub> scale linearly with mass.
                        </>
                      );
                    }
                    return (
                      <>
                        b = {powerMassExponent.toFixed(2)} &mdash; allometric scaling, so neither W
                        nor W/kg is held equal across rider masses.
                      </>
                    );
                  })()}
                </p>

                <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface-alt/50">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="bg-surface-alt text-left text-fg-muted">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Rider / Type</th>
                        <th className="px-3 py-2.5 font-medium">Sustained Power</th>
                        <th className="px-3 py-2.5 font-medium">VO<sub>2max</sub> (rel)</th>
                        <th className="px-3 py-2.5 font-medium">VO<sub>2max</sub> (abs)</th>
                        <th className="px-3 py-2.5 font-medium">Peak Q&#775;<sub>max</sub></th>
                        <th className="px-3 py-2.5 font-medium">Peak SV<sub>max</sub></th>
                      </tr>
                    </thead>
                    <tbody>
                      {fickRows.map((row) => (
                        <tr
                          key={row.key}
                          className={`border-t border-border ${row.highlight ? 'bg-accent/10 text-fg' : 'text-fg'}`}
                        >
                          <th scope="row" className="px-3 py-2.5 text-left font-medium">
                            <div>{row.label}</div>
                            <div className="text-xs font-normal text-fg-muted">
                              {row.subtitle} &middot; {row.massKg.toFixed(1)} kg
                            </div>
                          </th>
                          <td className="px-3 py-2.5">
                            {Math.round(row.mechanicalPowerW)} W{' '}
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
                  Assumptions: 1 L O<sub>2</sub> = 348.67 W&middot;min (P&eacute;ronnet &amp;
                  Massicotte, 1991), drivetrain efficiency 97.6%, peak a&ndash;vO<sub>2</sub> diff =
                  170 mL O<sub>2</sub>/L blood (elite male endurance range 165&ndash;180 mL/L), and
                  HR<sub>max</sub> = 190 bpm. The 5.5 W/kg default and 85% fVO<sub>2max</sub>{' '}
                  default (adjustable 60&ndash;95%: ~60&ndash;70% for a full 4&ndash;5 h stage,
                  ~80&ndash;87% for a decisive 40&ndash;60 min climb/TT, ~88&ndash;93% for a shorter
                  15&ndash;30 min climb; Joyner &amp; Coyle, 2008; Lucia et al., 2001, 2003). Lighter climbers carry higher relative VO
                  <sub>2max</sub>; heavier rouleurs require larger absolute VO<sub>2max</sub> and
                  stroke volume to push higher absolute watts on the flat.
                </p>
              </section>

              <section className="rounded-[20px] border border-border bg-surface p-5 text-sm leading-relaxed text-fg-muted">
                <h2 className="mb-2 text-base font-semibold text-fg">What this leaves out</h2>
                <p>
                  This is a model of body size, not a race prediction. Every rider gets the same
                  fitness for their size, which no real start list has. A real flat stage ends in a
                  sprint this model can&rsquo;t see. The bunch here is a simple rule: below a
                  gradient, everyone rides at the average rider&rsquo;s pace, and above it nobody
                  shelters. It has no saving from the draft, which is worth most at high speed. That
                  is why breaks score well on flat stages here, even though a break of a few riders
                  rarely beats a chasing bunch there. A break is one type&rsquo;s average rider, and
                  a lead under {MIN_BREAK_MARGIN_S} s at the finish doesn&rsquo;t count as a break.
                  It also ignores tactics, fatigue, pacing, wind and cornering. Descents are capped
                  at 80 km/h. Heights and weights come from Wikidata and can be out of date. What
                  the model does show is the price each body pays on each road when everything else
                  is held equal.
                </p>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

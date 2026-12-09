import { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { NumberField } from '../common/NumberField';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';
import { mechanicalPowerOutput } from '../../physics/power';
import { toRiderPhysicalParams } from '../../physics/simulate';
import { ARCHETYPE_ORDER, type ArchetypeName } from '../../tdf/kmeans';
import { TOUR_YEARS, type TourYearId } from '../../tdf/tour';
import { buildTourRiderConfig, loadTourPelotonBundle, type TourPelotonBundle } from '../../tdf/tourPresets';
import { riderId, type TourRider } from '../../tdf/tourResults';

export type PowerInputMode = 'metabolic' | 'mechanical';

export interface RiderIdentityMeta {
  kind: 'custom' | 'archetype' | 'tour-rider';
  name: string;
  subtitle?: string;
  year?: TourYearId;
  archetype?: ArchetypeName;
  estimated?: boolean;
}

interface RiderParameterPanelProps {
  label: string;
  accentClassName: string;
  rider: RiderConfigContextValue;
  identity?: RiderIdentityMeta;
  onIdentityChange?: (meta: RiderIdentityMeta) => void;
}

const ARCHETYPE_PILLS: ArchetypeName[] = ARCHETYPE_ORDER;

/**
 * Compact Apple HIG Rider card with Tour Rider (2022–2027) & Archetype picker,
 * primary Metabolic W / Mechanical W power input with live W/kg badge, and
 * secondary Aero/Bike/Conditions tucked in a clean <details> disclosure.
 */
export function RiderParameterPanel({
  label,
  accentClassName,
  rider,
  identity,
  onIdentityChange,
}: RiderParameterPanelProps) {
  const { config, setPhysiologyField, setAeroField, setConditionsField, loadPreset } = rider;

  const [localIdentity, setLocalIdentity] = useState<RiderIdentityMeta>({
    kind: 'custom',
    name: 'Custom',
  });
  const activeIdentity = identity ?? localIdentity;
  const updateIdentity = (next: RiderIdentityMeta) => {
    setLocalIdentity(next);
    onIdentityChange?.(next);
  };

  const [powerMode, setPowerMode] = useState<PowerInputMode>('metabolic');
  const [yearSelection, setYearSelection] = useState<{
    base: TourYearId | undefined;
    picked: TourYearId;
  } | null>(null);
  const tourYear: TourYearId =
    yearSelection && yearSelection.base === activeIdentity.year
      ? yearSelection.picked
      : (activeIdentity.year ?? 2027);
  const [bundle, setBundle] = useState<TourPelotonBundle | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const searchId = useId();
  const riderSelectId = useId();
  const yearSelectId = useId();

  useEffect(() => {
    let live = true;
    loadTourPelotonBundle(tourYear).then((loaded) => {
      if (live) setBundle(loaded);
    });
    return () => {
      live = false;
    };
  }, [tourYear]);

  const activeBundle = bundle?.year === tourYear ? bundle : null;

  const sortedRiders = useMemo(() => {
    if (!activeBundle) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = activeBundle.riders.filter((r) => {
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.team.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [activeBundle, searchQuery]);

  const physical = toRiderPhysicalParams(config);
  const mechanicalW = mechanicalPowerOutput(config.physiology, physical);
  const wkg = config.physiology.riderMassKg > 0 ? mechanicalW / config.physiology.riderMassKg : 0;

  function applyArchetype(arch: ArchetypeName) {
    if (!activeBundle) return;
    const mean = activeBundle.archetypeMeans[arch];
    const preset = buildTourRiderConfig(
      arch,
      mean.heightM,
      mean.massKg,
      activeBundle.reference,
      config.conditions,
    );
    loadPreset(preset);
    updateIdentity({
      kind: 'archetype',
      name: arch,
      subtitle: `${tourYear} peloton mean · ${Math.round(mean.heightM * 100)} cm · ${mean.massKg.toFixed(1)} kg`,
      year: tourYear,
      archetype: arch,
      estimated: false,
    });
  }

  function applyTourRider(selected: TourRider) {
    if (!activeBundle) return;
    const arch = activeBundle.classification.type.get(riderId(selected)) ?? 'All-Rounder';
    const preset = buildTourRiderConfig(
      arch,
      selected.heightM,
      selected.massKg,
      activeBundle.reference,
      config.conditions,
    );
    loadPreset(preset);
    updateIdentity({
      kind: 'tour-rider',
      name: selected.name,
      subtitle: `${selected.team} · ${arch} · ${Math.round(selected.heightM * 100)} cm`,
      year: tourYear,
      archetype: arch,
      estimated: selected.massEstimated || selected.heightEstimated,
    });
  }

  function markCustom() {
    if (activeIdentity.kind !== 'custom') {
      updateIdentity({ kind: 'custom', name: 'Custom' });
    }
  }

  function handlePowerChange(nextVal: number) {
    markCustom();
    if (powerMode === 'metabolic') {
      setPhysiologyField('metabolicPowerW', nextVal);
    } else {
      const denom = config.physiology.grossEfficiency * (config.aero.drivetrainEfficiencyPct / 100);
      if (denom > 0) {
        setPhysiologyField('metabolicPowerW', nextVal / denom);
      }
    }
  }

  const displayedPower =
    powerMode === 'metabolic'
      ? Math.round(config.physiology.metabolicPowerW * 10) / 10
      : Math.round(mechanicalW * 10) / 10;

  const selectedTourRiderValue =
    activeIdentity.kind === 'tour-rider' &&
    sortedRiders.some((r) => r.name === activeIdentity.name)
      ? activeIdentity.name
      : '';

  return (
    <div className="card flex flex-col gap-3.5 p-4" aria-label={`${label} configuration`}>
      {/* Header + Live W/kg Readout */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`text-base font-bold ${accentClassName}`}>{label}</h3>
            {activeIdentity.kind !== 'custom' && (
              <span className="truncate rounded-full border border-border bg-surface-alt px-2 py-0.5 text-xs font-semibold text-fg">
                {activeIdentity.name}
              </span>
            )}
            {activeIdentity.estimated && (
              <span
                title="Height or mass estimated from peloton regression"
                className="rounded-full border border-accent/40 bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent-ink"
              >
                estimated
              </span>
            )}
          </div>
          {activeIdentity.subtitle && (
            <p className="mt-0.5 truncate text-xs text-fg-muted">{activeIdentity.subtitle}</p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface-alt px-2.5 py-1 text-right tabular-nums">
          <div className="text-sm font-bold text-fg">{wkg.toFixed(2)} W/kg</div>
          <div className="text-[11px] text-fg-muted">
            {Math.round(mechanicalW)} W mech &middot; {Math.round(config.physiology.metabolicPowerW)} W metab
          </div>
        </div>
      </div>

      {/* Archetype + Custom Quick Pills + Tour Year */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label={`${label} preset archetype`} className="flex flex-wrap gap-1">
          {ARCHETYPE_PILLS.map((arch) => {
            const pressed = activeIdentity.kind === 'archetype' && activeIdentity.archetype === arch;
            return (
              <button
                key={arch}
                type="button"
                aria-pressed={pressed}
                disabled={!activeBundle}
                onClick={() => applyArchetype(arch)}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  pressed
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-border bg-surface-alt text-fg-muted hover:text-fg'
                }`}
              >
                {arch}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={activeIdentity.kind === 'custom'}
            onClick={() => updateIdentity({ kind: 'custom', name: 'Custom' })}
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
              activeIdentity.kind === 'custom'
                ? 'border-accent bg-accent text-on-accent'
                : 'border-border bg-surface-alt text-fg-muted hover:text-fg'
            }`}
          >
            Custom
          </button>
        </div>

        <label htmlFor={yearSelectId} className="flex items-center gap-1.5 text-xs text-fg-muted">
          <span>Tour</span>
          <select
            id={yearSelectId}
            aria-label={`${label} Tour year`}
            value={tourYear}
            onChange={(e) =>
              setYearSelection({
                base: activeIdentity.year,
                picked: Number(e.target.value) as TourYearId,
              })
            }
            className="rounded-lg border border-border bg-surface-alt px-2 py-0.5 text-xs font-semibold tabular-nums text-fg"
          >
            {TOUR_YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Searchable Tour Rider Picker */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label htmlFor={searchId} className="relative flex items-center">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 text-fg-subtle"
            aria-hidden="true"
          />
          <input
            id={searchId}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${tourYear} riders…`}
            aria-label={`Search ${label} Tour rider`}
            className="w-full rounded-xl border border-border bg-surface-alt py-1.5 pl-8 pr-2.5 text-xs text-fg placeholder:text-fg-subtle outline-none focus:border-accent"
          />
        </label>

        <select
          id={riderSelectId}
          aria-label={`Select ${label} Tour rider`}
          value={selectedTourRiderValue}
          disabled={!activeBundle}
          onChange={(e) => {
            const picked = sortedRiders.find((r) => r.name === e.target.value);
            if (picked) applyTourRider(picked);
          }}
          className="w-full rounded-xl border border-border bg-surface-alt px-2.5 py-1.5 text-xs text-fg outline-none focus:border-accent disabled:opacity-50"
        >
          <option value="">
            {activeBundle
              ? `Pick Tour rider (${sortedRiders.length})`
              : `Loading ${tourYear} list…`}
          </option>
          {sortedRiders.map((r) => (
            <option key={r.name} value={r.name}>
              {r.name} ({r.team}) · {r.massKg.toFixed(0)} kg
              {r.massEstimated ? '*' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Power Mode Toggle (Metabolic W primary | Mechanical W) */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-muted">Power entry</span>
        <div
          role="group"
          aria-label={`${label} power entry mode`}
          className="inline-grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-alt p-0.5"
        >
          <button
            type="button"
            aria-pressed={powerMode === 'metabolic'}
            onClick={() => setPowerMode('metabolic')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              powerMode === 'metabolic'
                ? 'bg-accent text-on-accent'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            Metabolic W
          </button>
          <button
            type="button"
            aria-pressed={powerMode === 'mechanical'}
            onClick={() => setPowerMode('mechanical')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              powerMode === 'mechanical'
                ? 'bg-accent text-on-accent'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            Mechanical W
          </button>
        </div>
      </div>

      {/* Primary Physiology & Mass Inputs */}
      <div className="grid grid-cols-3 gap-2.5">
        <NumberField
          label={powerMode === 'metabolic' ? 'Metabolic Power (W)' : 'Mechanical Power (W)'}
          value={displayedPower}
          onChange={handlePowerChange}
          step={powerMode === 'metabolic' ? 5 : 1}
        />
        <NumberField
          label="Gross Efficiency"
          value={config.physiology.grossEfficiency}
          onChange={(v) => {
            markCustom();
            setPhysiologyField('grossEfficiency', v);
          }}
          step={0.001}
        />
        <NumberField
          label="Rider Mass (kg)"
          value={config.physiology.riderMassKg}
          onChange={(v) => {
            markCustom();
            setPhysiologyField('riderMassKg', v);
          }}
          step={0.1}
        />
      </div>

      {/* Secondary Aero, Bike & Conditions Disclosure */}
      <details className="group rounded-xl border border-border bg-surface-alt/40 px-3 py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
          <span>
            Aero, bike &amp; conditions{' '}
            <span className="font-normal tabular-nums text-fg-subtle">
              (CdA {config.aero.cda.toFixed(3)} m² &middot; Bike {config.physiology.bikeMassKg.toFixed(1)} kg)
            </span>
          </span>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <NumberField
              label="Bike Mass (kg)"
              value={config.physiology.bikeMassKg}
              onChange={(v) => {
                markCustom();
                setPhysiologyField('bikeMassKg', v);
              }}
              step={0.1}
            />
            <NumberField
              label="CdA (m²)"
              value={config.aero.cda}
              onChange={(v) => {
                markCustom();
                setAeroField('cda', v);
              }}
              step={0.001}
            />
            <NumberField
              label="Crr"
              value={config.aero.crr}
              onChange={(v) => setAeroField('crr', v)}
              step={0.0001}
            />
            <NumberField
              label="Spoke Drag Factor"
              value={config.aero.spokeDragFactor}
              onChange={(v) => setAeroField('spokeDragFactor', v)}
              step={0.0001}
            />
            <NumberField
              label="Drivetrain Eff. (%)"
              value={config.aero.drivetrainEfficiencyPct}
              onChange={(v) => setAeroField('drivetrainEfficiencyPct', v)}
              step={0.1}
            />
          </div>

          <div className="border-t border-border/60 pt-2.5">
            <p className="mb-2 text-[11px] text-fg-subtle">
              Per-rider weather/physics conditions (course slope &amp; distance are shared above).
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <NumberField
                label="Wind Vel. (m/s)"
                value={config.conditions.windVelocityMs}
                onChange={(v) => setConditionsField('windVelocityMs', v)}
                step={0.1}
              />
              <NumberField
                label="Wind Dir. (°)"
                value={config.conditions.windDirectionDeg}
                onChange={(v) => setConditionsField('windDirectionDeg', v)}
                step={1}
              />
              <NumberField
                label="Ride Dir. (°)"
                value={config.conditions.rideDirectionDeg}
                onChange={(v) => setConditionsField('rideDirectionDeg', v)}
                step={1}
              />
              <NumberField
                label="Air Density (kg/m³)"
                value={config.conditions.airDensityKgM3}
                onChange={(v) => setConditionsField('airDensityKgM3', v)}
                step={0.001}
              />
              <NumberField
                label="Gravity (m/s²)"
                value={config.conditions.gravityMs2}
                onChange={(v) => setConditionsField('gravityMs2', v)}
                step={0.01}
              />
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}

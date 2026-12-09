import { useState } from 'react';
import { ArrowLeftRight, Copy, Zap } from 'lucide-react';
import { CoursePanel } from '../components/course/CoursePanel';
import {
  RiderParameterPanel,
  type RiderIdentityMeta,
} from '../components/rider-panel/RiderParameterPanel';
import { SimulationResults } from '../components/results/SimulationResults';
import { useCourseContext } from '../context/courseContext';
import { useRiderOneConfig } from '../context/riderOneContext';
import { useRiderTwoConfig } from '../context/riderTwoContext';
import { useSimulationResult } from '../hooks/useSimulationResults';
import { extractYearClimbs, loadTourYear, type TourYearId } from '../tdf/tour';
import { buildTourRiderConfig, loadTourPelotonBundle } from '../tdf/tourPresets';
import { riderId } from '../tdf/tourResults';

interface IconicDuelPreset {
  id: string;
  title: string;
  subtitle: string;
  year: TourYearId;
  stageNumber: number;
  kind: 'stage' | 'highest-hc-climb';
  rider1Query: string | { kind: 'archetype'; name: 'All-Rounder'; massDeltaKg?: number; cdaDeltaM2?: number; label: string };
  rider2Query: string | { kind: 'archetype'; name: 'All-Rounder'; massDeltaKg?: number; cdaDeltaM2?: number; label: string };
}

const ICONIC_DUELS: IconicDuelPreset[] = [
  {
    id: 'galibier-2026',
    title: '2026 Galibier HC · Climber vs. Rouleur',
    subtitle: 'Vingegaard vs. Ganna · 2,632 m summit',
    year: 2026,
    stageNumber: 20,
    kind: 'highest-hc-climb',
    rider1Query: 'Jonas Vingegaard',
    rider2Query: 'Filippo Ganna',
  },
  {
    id: 'portet-2027',
    title: '2027 Col du Portet · Mountain Stage',
    subtitle: 'Pogačar vs. Vingegaard · Stage 18',
    year: 2027,
    stageNumber: 18,
    kind: 'stage',
    rider1Query: 'Tadej Pogacar',
    rider2Query: 'Jonas Vingegaard',
  },
  {
    id: 'itt-2027',
    title: '2027 Flat ITT · Aero vs. Power',
    subtitle: 'Evenepoel vs. Ganna · 38.2 km TT',
    year: 2027,
    stageNumber: 7,
    kind: 'stage',
    rider1Query: 'Remco Evenepoel',
    rider2Query: 'Filippo Ganna',
  },
  {
    id: 'mass-vs-cda',
    title: 'Alpe d’Huez · −2 kg vs. −0.02 m² CdA',
    subtitle: 'Identical power · Gravity vs. Aero',
    year: 2026,
    stageNumber: 19,
    kind: 'highest-hc-climb',
    rider1Query: { kind: 'archetype', name: 'All-Rounder', massDeltaKg: -2, label: 'All-Rounder (−2 kg)' },
    rider2Query: { kind: 'archetype', name: 'All-Rounder', cdaDeltaM2: -0.02, label: 'All-Rounder (−0.02 m² CdA)' },
  },
];

export function SimulatorPage() {
  const rider1 = useRiderOneConfig();
  const rider2 = useRiderTwoConfig();
  const {
    activeRoute,
    activeClimbs,
    altitudeAdjustedAirDensity,
    selectTourStage,
    selectTourClimb,
  } = useCourseContext();

  const [rider1Meta, setRider1Meta] = useState<RiderIdentityMeta>({
    kind: 'custom',
    name: 'Custom',
  });
  const [rider2Meta, setRider2Meta] = useState<RiderIdentityMeta>({
    kind: 'custom',
    name: 'Custom',
  });
  const [loadingDuelId, setLoadingDuelId] = useState<string | null>(null);
  const [activeDuelId, setActiveDuelId] = useState<string | null>(null);

  const result = useSimulationResult(rider1.config, rider2.config, activeRoute, {
    altitudeAdjustedAirDensity,
  });

  function handleSwapRiders() {
    const r1Cfg = rider1.config;
    const r2Cfg = rider2.config;
    const m1 = rider1Meta;
    const m2 = rider2Meta;
    rider1.loadPreset(r2Cfg);
    rider2.loadPreset(r1Cfg);
    setRider1Meta(m2);
    setRider2Meta(m1);
    setActiveDuelId(null);
  }

  function handleMatchRider1() {
    const r1Cfg = rider1.config;
    rider2.loadPreset({
      physiology: { ...r1Cfg.physiology },
      aero: { ...r1Cfg.aero },
      conditions: { ...r1Cfg.conditions },
    });
    setRider2Meta({
      ...rider1Meta,
      subtitle: rider1Meta.subtitle ? `${rider1Meta.subtitle} (matched)` : 'Matched to Rider 1',
    });
    setActiveDuelId(null);
  }

  async function handleLaunchDuel(duel: IconicDuelPreset) {
    setLoadingDuelId(duel.id);
    try {
      const [{ stages }, bundle] = await Promise.all([
        loadTourYear(duel.year),
        loadTourPelotonBundle(duel.year),
      ]);

      const stage = stages.find((s) => s.stage === duel.stageNumber) ?? stages[0];
      if (stage) {
        if (duel.kind === 'highest-hc-climb') {
          const stageClimbs = extractYearClimbs([stage], duel.year).sort(
            (a, b) => b.summitElevationM - a.summitElevationM,
          );
          const climbEntry = stageClimbs[0];
          if (climbEntry) {
            selectTourClimb(duel.year, climbEntry, stage);
          } else {
            selectTourStage(duel.year, stage);
          }
        } else {
          selectTourStage(duel.year, stage);
        }
      }

      const resolveRider = (
        spec: IconicDuelPreset['rider1Query'],
        baseConditions: typeof rider1.config.conditions,
      ): { config: typeof rider1.config; meta: RiderIdentityMeta } => {
        if (typeof spec === 'string') {
          const found =
            bundle.riders.find((r) => r.name.toLowerCase() === spec.toLowerCase()) ??
            bundle.riders[0]!;
          const arch = bundle.classification.type.get(riderId(found)) ?? 'All-Rounder';
          return {
            config: buildTourRiderConfig(
              arch,
              found.heightM,
              found.massKg,
              bundle.reference,
              baseConditions,
            ),
            meta: {
              kind: 'tour-rider',
              name: found.name,
              subtitle: `${found.team} · ${arch} · ${Math.round(found.heightM * 100)} cm`,
              year: duel.year,
              archetype: arch,
              estimated: found.massEstimated || found.heightEstimated,
            },
          };
        }
        const mean = bundle.archetypeMeans[spec.name];
        const baseCfg = buildTourRiderConfig(
          spec.name,
          mean.heightM,
          mean.massKg,
          bundle.reference,
          baseConditions,
        );
        return {
          config: {
            ...baseCfg,
            physiology: {
              ...baseCfg.physiology,
              riderMassKg: Number(
                (baseCfg.physiology.riderMassKg + (spec.massDeltaKg ?? 0)).toFixed(1),
              ),
            },
            aero: {
              ...baseCfg.aero,
              cda: Number((baseCfg.aero.cda + (spec.cdaDeltaM2 ?? 0)).toFixed(4)),
            },
          },
          meta: {
            kind: 'custom',
            name: spec.label,
            subtitle: `Base ${duel.year} ${spec.name} (${mean.massKg.toFixed(1)} kg)`,
            year: duel.year,
          },
        };
      };

      const r1 = resolveRider(duel.rider1Query, rider1.config.conditions);
      const r2 = resolveRider(duel.rider2Query, rider2.config.conditions);
      rider1.loadPreset(r1.config);
      rider2.loadPreset(r2.config);
      setRider1Meta(r1.meta);
      setRider2Meta(r2.meta);
      setActiveDuelId(duel.id);
    } finally {
      setLoadingDuelId(null);
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Apple HIG Header */}
      <header className="max-w-3xl">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-accent-ink">
          Head-to-Head Physics Simulator &middot; 2022–2027 Tour Data
        </p>
        <h1 className="mb-2.5 text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[40px] sm:leading-[1.08]">
          Compare two riders on any course
        </h1>
        <p className="text-base leading-relaxed text-fg-muted">
          Load any 2022–2027 Tour de France stage, categorized climb, GPX file, or custom grade,
          then race two Tour riders or custom physiological builds solo head-to-head.
        </p>
      </header>

      {/* Iconic Duels Quick-Launch Strip */}
      <section aria-label="Iconic duels">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
          <Zap size={13} className="text-accent-ink" aria-hidden="true" />
          <span>Iconic Duels — 1-click scenarios</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {ICONIC_DUELS.map((duel) => {
            const active = activeDuelId === duel.id;
            const loading = loadingDuelId === duel.id;
            return (
              <button
                key={duel.id}
                type="button"
                aria-pressed={active}
                disabled={loading}
                onClick={() => handleLaunchDuel(duel)}
                className={`rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-accent bg-accent text-on-accent shadow-sm'
                    : 'border-border bg-surface hover:border-accent/60 hover:bg-surface-alt'
                }`}
              >
                <div className={`text-xs font-bold ${active ? 'text-on-accent' : 'text-fg'}`}>
                  {loading ? 'Loading Tour data…' : duel.title}
                </div>
                <div
                  className={`mt-0.5 text-[11px] ${
                    active ? 'text-on-accent/80' : 'text-fg-muted'
                  }`}
                >
                  {duel.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Course & Environment Dock */}
      <CoursePanel rider1={rider1} rider2={rider2} />

      {/* Side-by-Side Rider 1 & Rider 2 Dock */}
      <section aria-label="Rider comparison dock" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-fg">Riders</h2>
            <p className="text-xs text-fg-muted">
              Solo head-to-head — every time gap comes strictly from physiology, mass, and
              aerodynamics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSwapRiders}
              className="btn-secondary !px-3 !py-1.5 !text-xs"
            >
              <ArrowLeftRight size={13} aria-hidden="true" />
              Swap Riders
            </button>
            <button
              type="button"
              onClick={handleMatchRider1}
              className="btn-secondary !px-3 !py-1.5 !text-xs"
            >
              <Copy size={13} aria-hidden="true" />
              Match Rider 1
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RiderParameterPanel
            label="Rider 1"
            accentClassName="text-rider1"
            rider={rider1}
            identity={rider1Meta}
            onIdentityChange={(meta) => {
              setRider1Meta(meta);
              setActiveDuelId(null);
            }}
          />
          <RiderParameterPanel
            label="Rider 2"
            accentClassName="text-rider2"
            rider={rider2}
            identity={rider2Meta}
            onIdentityChange={(meta) => {
              setRider2Meta(meta);
              setActiveDuelId(null);
            }}
          />
        </div>
      </section>

      {/* Full-Width Feature Results & Synchronized Charts */}
      <SimulationResults
        rider1={rider1.config}
        rider2={rider2.config}
        route={activeRoute}
        result={result}
        altitudeAdjustedAirDensity={altitudeAdjustedAirDensity}
        climbs={activeClimbs}
        rider1Name={rider1Meta.kind !== 'custom' || rider1Meta.name !== 'Custom' ? rider1Meta.name : undefined}
        rider2Name={rider2Meta.kind !== 'custom' || rider2Meta.name !== 'Custom' ? rider2Meta.name : undefined}
      />
    </div>
  );
}

import type { RiderConfig } from '../physics/types';
import { DEFAULT_ARCHETYPE_SETTINGS, buildRider, toRiderConfig, type PelotonReference } from './archetypeModel';
import { classifyBySuitability, type Classification } from './classify';
import { ARCHETYPE_ORDER, type ArchetypeName } from './kmeans';
import { loadTourRiders, type TourYearId } from './tour';
import { pelotonReference, riderId, type TourRider } from './tourResults';

export interface ArchetypeMean {
  heightM: number;
  massKg: number;
  count: number;
}

export interface TourPelotonBundle {
  year: TourYearId;
  startListYear: number;
  riders: TourRider[];
  reference: PelotonReference;
  classification: Classification;
  archetypeMeans: Record<ArchetypeName, ArchetypeMean>;
}

const bundleCache = new Map<TourYearId, Promise<TourPelotonBundle>>();

/**
 * Loads and caches a Tour year's start list, suitability classification,
 * and archetype mean body dimensions so both Rider panels and Iconic Duels
 * share one cached computation.
 */
export function loadTourPelotonBundle(year: TourYearId): Promise<TourPelotonBundle> {
  const cached = bundleCache.get(year);
  if (cached) return cached;

  const promise = loadTourRiders(year).then((data) => {
    const reference = pelotonReference(data.riders);
    const classification = classifyBySuitability(
      data.riders.map((r) => ({ id: riderId(r), heightM: r.heightM, massKg: r.massKg })),
      reference,
      DEFAULT_ARCHETYPE_SETTINGS,
    );
    const archetypeMeans = Object.fromEntries(
      ARCHETYPE_ORDER.map((name) => {
        const members = data.riders.filter((r) => classification.type.get(riderId(r)) === name);
        const count = members.length;
        const heightM = count
          ? members.reduce((sum, r) => sum + r.heightM, 0) / count
          : reference.heightM;
        const massKg = count
          ? members.reduce((sum, r) => sum + r.massKg, 0) / count
          : reference.massKg;
        return [name, { heightM, massKg, count }];
      }),
    ) as Record<ArchetypeName, ArchetypeMean>;

    return {
      year,
      startListYear: data.startListYear,
      riders: data.riders,
      reference,
      classification,
      archetypeMeans,
    };
  });

  bundleCache.set(year, promise);
  return promise;
}

export function buildTourRiderConfig(
  archetype: ArchetypeName,
  heightM: number,
  massKg: number,
  reference: PelotonReference,
  baseConditions?: RiderConfig['conditions'],
): RiderConfig {
  const built = buildRider(archetype, heightM, massKg, reference, DEFAULT_ARCHETYPE_SETTINGS);
  const airDensity = baseConditions?.airDensityKgM3 ?? 1.2;
  const cfg = toRiderConfig(built, DEFAULT_ARCHETYPE_SETTINGS, airDensity);
  if (!baseConditions) return cfg;
  return {
    ...cfg,
    conditions: { ...baseConditions },
  };
}

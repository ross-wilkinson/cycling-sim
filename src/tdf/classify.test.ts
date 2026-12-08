import { describe, expect, it } from 'vitest';
import { DEFAULT_ARCHETYPE_SETTINGS } from './archetypeModel';
import { classifyBySuitability, type BodyRider } from './classify';
import { samplePeloton } from './peloton';

const background: BodyRider[] = samplePeloton(2026).map((r) => ({ id: `s${r.id}`, heightM: r.heightM, massKg: r.massKg }));
const probes: BodyRider[] = [
  { id: 'tall-light', heightM: 1.86, massKg: 62 },
  { id: 'short-light', heightM: 1.7, massKg: 58 },
  { id: 'tall-heavy', heightM: 1.93, massKg: 83 },
  { id: 'short-heavy', heightM: 1.75, massKg: 76 },
  { id: 'middle', heightM: 1.81, massKg: 68.6 },
];
const riders = [...background, ...probes];
const reference = { heightM: 1.81, massKg: 68.6 };
const result = classifyBySuitability(riders, reference, DEFAULT_ARCHETYPE_SETTINGS);

describe('classifyBySuitability', () => {
  it('puts a tall but light rider with the climbers', () => {
    expect(result.type.get('tall-light')).toBe('Climber');
    expect(result.type.get('short-light')).toBe('Climber');
  });

  it('puts heavy riders with the rouleurs, tall or short', () => {
    expect(result.type.get('tall-heavy')).toBe('Rouleur');
    expect(result.type.get('short-heavy')).toBe('Rouleur');
  });

  it('puts a median rider in the middle group', () => {
    expect(result.type.get('middle')).toBe('All-Rounder');
  });

  it('orders the groups: climbers fastest uphill, rouleurs fastest on the flat', () => {
    const c = result.centroids;
    expect(c.Climber.climbPct).toBeLessThan(c['All-Rounder'].climbPct);
    expect(c['All-Rounder'].climbPct).toBeLessThan(c.Rouleur.climbPct);
    expect(c.Rouleur.flatPct).toBeLessThan(c.Climber.flatPct);
    expect(c.Climber.count + c['All-Rounder'].count + c.Rouleur.count).toBe(riders.length);
  });

  it('weights mass over height: 1 kg moves a rider further than 1 cm', () => {
    const base = classifyBySuitability([...background, { id: 'x', heightM: 1.8, massKg: 68 }], reference, DEFAULT_ARCHETYPE_SETTINGS);
    const kg = classifyBySuitability([...background, { id: 'x', heightM: 1.8, massKg: 69 }], reference, DEFAULT_ARCHETYPE_SETTINGS);
    const cm = classifyBySuitability([...background, { id: 'x', heightM: 1.81, massKg: 68 }], reference, DEFAULT_ARCHETYPE_SETTINGS);
    const move = (r: typeof base) => Math.hypot(r.climbPct.get('x')! - base.climbPct.get('x')!, r.flatPct.get('x')! - base.flatPct.get('x')!);
    expect(move(kg)).toBeGreaterThan(move(cm));
  });
});

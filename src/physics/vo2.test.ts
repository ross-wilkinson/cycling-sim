import { describe, expect, it } from 'vitest';
import { computeVO2Profile, estimatedVO2maxAbsolute, estimatedVO2maxRelative, relativeVO2 } from './vo2';

describe('relativeVO2', () => {
  it('matches the source app default preset (1620W metabolic power, 57kg rider)', () => {
    // Hand-computed: (1620/348.67)*1000/57 ≈ 81.51 mL/kg/min
    expect(relativeVO2(1620, 57)).toBeCloseTo(81.51, 1);
  });

  it('scales inversely with rider mass for a fixed metabolic power', () => {
    expect(relativeVO2(1620, 114)).toBeCloseTo(relativeVO2(1620, 57) / 2, 6);
  });
});

describe('estimatedVO2maxRelative', () => {
  it('divides relative VO2 by the intensity fraction, defaulting to 0.90', () => {
    expect(estimatedVO2maxRelative(81, 0.9)).toBeCloseTo(90, 6);
    expect(estimatedVO2maxRelative(81)).toBeCloseTo(estimatedVO2maxRelative(81, 0.9), 9);
  });

  it('accepts a different intensity fraction', () => {
    expect(estimatedVO2maxRelative(80, 0.8)).toBeCloseTo(100, 6);
  });
});

describe('estimatedVO2maxAbsolute', () => {
  it('converts relative VO2max (mL/kg/min) to absolute VO2max (L/min)', () => {
    // 90 mL/kg/min * 57kg / 1000 = 5.13 L/min
    expect(estimatedVO2maxAbsolute(90, 57)).toBeCloseTo(5.13, 6);
  });
});

describe('computeVO2Profile', () => {
  it('composes relativeVO2 -> estimatedVO2maxRelative -> estimatedVO2maxAbsolute consistently', () => {
    const profile = computeVO2Profile(1620, 57);
    const rel = relativeVO2(1620, 57);
    const maxRel = estimatedVO2maxRelative(rel);
    const maxAbs = estimatedVO2maxAbsolute(maxRel, 57);

    expect(profile.relativeVO2MlKgMin).toBeCloseTo(rel, 9);
    expect(profile.vo2maxRelativeMlKgMin).toBeCloseTo(maxRel, 9);
    expect(profile.vo2maxAbsoluteLMin).toBeCloseTo(maxAbs, 9);
  });

  it('round-trips: vo2maxAbsolute * 1000 / mass equals vo2maxRelative', () => {
    const profile = computeVO2Profile(1400, 70);
    expect((profile.vo2maxAbsoluteLMin * 1000) / 70).toBeCloseTo(profile.vo2maxRelativeMlKgMin, 6);
  });

  it('accepts a custom intensity fraction', () => {
    const defaultProfile = computeVO2Profile(1620, 57);
    const customProfile = computeVO2Profile(1620, 57, 0.85);
    expect(customProfile.vo2maxRelativeMlKgMin).toBeGreaterThan(defaultProfile.vo2maxRelativeMlKgMin);
  });
});

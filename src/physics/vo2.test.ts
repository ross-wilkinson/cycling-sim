import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FICK_ASSUMPTIONS,
  computeFickCardioEstimate,
  computeVO2Profile,
  estimatedVO2maxAbsolute,
  estimatedVO2maxRelative,
  relativeVO2,
} from './vo2';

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

describe('computeFickCardioEstimate', () => {
  it('satisfies Fick principle identity: Q_max * a-vO2_diff = VO2max and HR_max * SV_max = Q_max', () => {
    // 65 kg rider holding 360 W (~5.54 W/kg) under default elite endurance assumptions
    const est = computeFickCardioEstimate(360, 65, DEFAULT_FICK_ASSUMPTIONS);
    const reconstructedVo2LMin = (est.peakCardiacOutputLMin * DEFAULT_FICK_ASSUMPTIONS.avO2DiffMaxMlPerL) / 1000;
    expect(reconstructedVo2LMin).toBeCloseTo(est.vo2maxAbsoluteLMin, 6);
    const reconstructedQ = (DEFAULT_FICK_ASSUMPTIONS.hrMaxBpm * est.peakStrokeVolumeMl) / 1000;
    expect(reconstructedQ).toBeCloseTo(est.peakCardiacOutputLMin, 6);
    // Physiologically plausible WorldTour range
    expect(est.vo2maxRelativeMlKgMin).toBeGreaterThan(75);
    expect(est.vo2maxRelativeMlKgMin).toBeLessThan(95);
    expect(est.peakCardiacOutputLMin).toBeGreaterThan(25);
    expect(est.peakCardiacOutputLMin).toBeLessThan(40);
  });

  it('shows higher relative VO2max for lighter climbers and higher absolute Q_max for heavier rouleurs at b=0.75', () => {
    const refMass = 68;
    const refPower = 5.5 * refMass;
    const climberPower = refPower * (60 / refMass) ** 0.75;
    const rouleurPower = refPower * (78 / refMass) ** 0.75;
    const climber = computeFickCardioEstimate(climberPower, 60);
    const rouleur = computeFickCardioEstimate(rouleurPower, 78);
    expect(climber.vo2maxRelativeMlKgMin).toBeGreaterThan(rouleur.vo2maxRelativeMlKgMin);
    expect(rouleur.peakCardiacOutputLMin).toBeGreaterThan(climber.peakCardiacOutputLMin);
    expect(rouleur.peakStrokeVolumeMl).toBeGreaterThan(climber.peakStrokeVolumeMl);
  });
});

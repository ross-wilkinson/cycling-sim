import { describe, expect, it } from 'vitest';
import { bearingDeg, haversineDistanceM } from './geo';

describe('haversineDistanceM', () => {
  it('is zero for identical points', () => {
    expect(haversineDistanceM(45, 10, 45, 10)).toBe(0);
  });

  it('matches the well-known ~111.32km per degree of latitude, within 1%', () => {
    const distance = haversineDistanceM(0, 0, 1, 0);
    expect(distance).toBeGreaterThan(111320 * 0.99);
    expect(distance).toBeLessThan(111320 * 1.01);
  });

  it('is symmetric', () => {
    const a = haversineDistanceM(51.5074, -0.1278, 48.8566, 2.3522); // London -> Paris
    const b = haversineDistanceM(48.8566, 2.3522, 51.5074, -0.1278); // Paris -> London
    expect(a).toBeCloseTo(b, 6);
  });

  it('gives a plausible London-to-Paris distance (~344km)', () => {
    const distance = haversineDistanceM(51.5074, -0.1278, 48.8566, 2.3522);
    expect(distance / 1000).toBeGreaterThan(330);
    expect(distance / 1000).toBeLessThan(360);
  });
});

describe('bearingDeg', () => {
  it('is ~0° for due north', () => {
    expect(bearingDeg(45, 10, 46, 10)).toBeCloseTo(0, 0);
  });

  it('is ~90° for due east near the equator', () => {
    expect(bearingDeg(0, 10, 0, 11)).toBeCloseTo(90, 0);
  });

  it('is ~180° for due south', () => {
    expect(bearingDeg(45, 10, 44, 10)).toBeCloseTo(180, 0);
  });

  it('is ~270° for due west near the equator', () => {
    expect(bearingDeg(0, 10, 0, 9)).toBeCloseTo(270, 0);
  });
});

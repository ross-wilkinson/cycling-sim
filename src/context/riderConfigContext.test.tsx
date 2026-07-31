import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createRiderConfigContext } from './riderConfigContext';
import { defaultRiderConfig } from './defaultRiderConfig';
import { useRiderOneConfig, RiderOneProvider } from './riderOneContext';
import { useRiderTwoConfig, RiderTwoProvider } from './riderTwoContext';

describe('createRiderConfigContext', () => {
  it('exposes the initial config and lets a field be updated via the Provider/hook pair', () => {
    const { RiderConfigProvider, useRiderConfig } = createRiderConfigContext(defaultRiderConfig());
    const { result } = renderHook(() => useRiderConfig(), { wrapper: RiderConfigProvider });

    expect(result.current.config.physiology.riderMassKg).toBe(57);

    act(() => {
      result.current.setPhysiologyField('riderMassKg', 70);
    });

    expect(result.current.config.physiology.riderMassKg).toBe(70);
  });

  it('loadPreset replaces the whole config and reset restores the original', () => {
    const initial = defaultRiderConfig();
    const { RiderConfigProvider, useRiderConfig } = createRiderConfigContext(initial);
    const { result } = renderHook(() => useRiderConfig(), { wrapper: RiderConfigProvider });

    const preset = { ...defaultRiderConfig(), physiology: { ...defaultRiderConfig().physiology, riderMassKg: 42 } };
    act(() => result.current.loadPreset(preset));
    expect(result.current.config.physiology.riderMassKg).toBe(42);

    act(() => result.current.reset());
    expect(result.current.config.physiology.riderMassKg).toBe(initial.physiology.riderMassKg);
  });

  it('throws a clear error when useRiderConfig is called outside its Provider', () => {
    const { useRiderConfig } = createRiderConfigContext(defaultRiderConfig());
    // Suppress React's expected console.error for the thrown-during-render case.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useRiderConfig())).toThrow(/must be used within/);
    spy.mockRestore();
  });
});

describe('RiderOneContext / RiderTwoContext independence', () => {
  it('are two distinct context instances — updating one never touches the other', () => {
    const rider1 = renderHook(() => useRiderOneConfig(), { wrapper: RiderOneProvider });
    const rider2 = renderHook(() => useRiderTwoConfig(), { wrapper: RiderTwoProvider });

    const rider2ConfigBefore = rider2.result.current.config;

    act(() => {
      rider1.result.current.setPhysiologyField('riderMassKg', 99);
    });

    expect(rider1.result.current.config.physiology.riderMassKg).toBe(99);
    // Rider 2's config object is referentially unchanged — its reducer was
    // never invoked, which is exactly what guarantees no re-render.
    expect(rider2.result.current.config).toBe(rider2ConfigBefore);
  });
});

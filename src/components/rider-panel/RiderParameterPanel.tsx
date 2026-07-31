import { NumberField } from '../common/NumberField';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';

interface RiderParameterPanelProps {
  label: string;
  accentClassName: string;
  rider: RiderConfigContextValue;
}

/**
 * Uses native <details>/<summary> for the three collapsible sections rather
 * than a hand-rolled JS accordion — free keyboard/screen-reader support,
 * open/closed state the browser already manages, zero extra state to wire.
 */
export function RiderParameterPanel({ label, accentClassName, rider }: RiderParameterPanelProps) {
  const { config, setPhysiologyField, setAeroField, setEnvironmentField, setDistanceKm } = rider;

  return (
    <div className="flex flex-col gap-2">
      <h3 className={`font-sans text-sm font-semibold ${accentClassName}`}>{label}</h3>

      <details className="rounded-lg border border-border bg-surface p-3" open>
        <summary className={`cursor-pointer font-sans text-sm font-semibold ${accentClassName}`}>
          Physiology &amp; Mass
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="Metabolic Power (W)"
            value={config.physiology.metabolicPowerW}
            onChange={(v) => setPhysiologyField('metabolicPowerW', v)}
            step={1}
          />
          <NumberField
            label="Gross Efficiency"
            value={config.physiology.grossEfficiency}
            onChange={(v) => setPhysiologyField('grossEfficiency', v)}
            step={0.0001}
          />
          <NumberField
            label="Rider Mass (kg)"
            value={config.physiology.riderMassKg}
            onChange={(v) => setPhysiologyField('riderMassKg', v)}
            step={0.1}
          />
          <NumberField
            label="Bike Mass (kg)"
            value={config.physiology.bikeMassKg}
            onChange={(v) => setPhysiologyField('bikeMassKg', v)}
            step={0.1}
          />
        </div>
      </details>

      <details className="rounded-lg border border-border bg-surface p-3">
        <summary className={`cursor-pointer font-sans text-sm font-semibold ${accentClassName}`}>
          Aero &amp; Resistance
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField label="CdA" value={config.aero.cda} onChange={(v) => setAeroField('cda', v)} step={0.0001} />
          <NumberField label="Crr" value={config.aero.crr} onChange={(v) => setAeroField('crr', v)} step={0.0001} />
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
      </details>

      <details className="rounded-lg border border-border bg-surface p-3">
        <summary className={`cursor-pointer font-sans text-sm font-semibold ${accentClassName}`}>Environment</summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="Slope (%)"
            value={config.environment.slopePct}
            onChange={(v) => setEnvironmentField('slopePct', v)}
            step={0.1}
          />
          <NumberField label="Distance (km)" value={config.distanceKm} onChange={setDistanceKm} step={0.1} />
          <NumberField
            label="Wind Vel. (m/s)"
            value={config.environment.windVelocityMs}
            onChange={(v) => setEnvironmentField('windVelocityMs', v)}
            step={0.1}
          />
          <NumberField
            label="Wind Dir. (°)"
            value={config.environment.windDirectionDeg}
            onChange={(v) => setEnvironmentField('windDirectionDeg', v)}
            step={1}
          />
          <NumberField
            label="Ride Dir. (°)"
            value={config.environment.rideDirectionDeg}
            onChange={(v) => setEnvironmentField('rideDirectionDeg', v)}
            step={1}
          />
          <NumberField
            label="Air Density (kg/m³)"
            value={config.environment.airDensityKgM3}
            onChange={(v) => setEnvironmentField('airDensityKgM3', v)}
            step={0.001}
          />
          <NumberField
            label="Gravity (m/s²)"
            value={config.environment.gravityMs2}
            onChange={(v) => setEnvironmentField('gravityMs2', v)}
            step={0.01}
          />
        </div>
      </details>
    </div>
  );
}

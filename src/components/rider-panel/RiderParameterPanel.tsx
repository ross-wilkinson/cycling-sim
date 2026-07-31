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
  const { config, setPhysiologyField, setAeroField, setConditionsField } = rider;

  return (
    <div className="flex flex-col gap-2">
      <h3 className={`text-sm font-semibold ${accentClassName}`}>{label}</h3>

      <details className="card p-3.5" open>
        <summary className={`cursor-pointer text-sm font-semibold ${accentClassName}`}>Physiology &amp; Mass</summary>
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

      <details className="card p-3.5">
        <summary className={`cursor-pointer text-sm font-semibold ${accentClassName}`}>Aero &amp; Resistance</summary>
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

      <details className="card p-3.5">
        <summary className={`cursor-pointer text-sm font-semibold ${accentClassName}`}>Conditions</summary>
        <p className="mt-2 text-xs text-fg-subtle">
          This rider&apos;s own weather/physics conditions — the course (slope &amp; distance) is shared by both
          riders, set once in the Course panel.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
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
      </details>
    </div>
  );
}

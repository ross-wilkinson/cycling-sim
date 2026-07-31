import { StaticComparisonTable } from '../kpi/StaticComparisonTable';
import { VelocityPowerChart } from '../charts/VelocityPowerChart';
import { useStaticComparison } from '../../hooks/useSimulationResults';
import { toRiderPhysicalParams } from '../../physics/simulate';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';

interface StaticAnalysisTabProps {
  rider1: RiderConfigContextValue;
  rider2: RiderConfigContextValue;
}

export function StaticAnalysisTab({ rider1, rider2 }: StaticAnalysisTabProps) {
  const result = useStaticComparison(rider1.config, rider2.config);

  return (
    <div className="flex flex-col gap-6">
      <StaticComparisonTable result={result} rider1Label="Rider 1" rider2Label="Rider 2" />
      <div>
        <h3 className="mb-2 text-base font-semibold text-fg">Velocity vs. Mechanical Power Output</h3>
        <VelocityPowerChart
          rider1={{
            label: 'Rider 1',
            color: CHART_COLORS.rider1,
            env: rider1.config.environment,
            rider: toRiderPhysicalParams(rider1.config),
            operatingVelocityMs: result.rider1.velocityMs,
            operatingPowerW: result.rider1.mechanicalPowerOutputW,
          }}
          rider2={{
            label: 'Rider 2',
            color: CHART_COLORS.rider2,
            env: rider2.config.environment,
            rider: toRiderPhysicalParams(rider2.config),
            operatingVelocityMs: result.rider2.velocityMs,
            operatingPowerW: result.rider2.mechanicalPowerOutputW,
          }}
        />
      </div>
    </div>
  );
}

import { StaticBreakdownChart } from '../charts/StaticBreakdownChart';
import { useStaticComparison } from '../../hooks/useSimulationResults';
import { CHART_COLORS } from '../../styles/chartTheme';
import type { RiderConfigContextValue } from '../../context/riderConfigContext';

interface StaticBreakdownTabProps {
  rider1: RiderConfigContextValue;
  rider2: RiderConfigContextValue;
}

export function StaticBreakdownTab({ rider1, rider2 }: StaticBreakdownTabProps) {
  const result = useStaticComparison(rider1.config, rider2.config);

  return (
    <StaticBreakdownChart
      rider1={{ label: 'Rider 1', color: CHART_COLORS.rider1, components: result.rider1.powerComponents }}
      rider2={{ label: 'Rider 2', color: CHART_COLORS.rider2, components: result.rider2.powerComponents }}
    />
  );
}

/**
 * Recharts renders plain SVG attributes, which resolve CSS custom properties
 * (`var(--x)`) directly through the cascade so theme toggles repaint every
 * chart without React re-renders.
 */
export const CHART_COLORS = {
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
  tooltipBg: 'var(--chart-tooltip-bg)',
  tooltipBorder: 'var(--chart-tooltip-border)',
  tooltipFg: 'var(--chart-tooltip-fg)',
  crosshair: 'var(--chart-crosshair)',

  rider1: 'var(--color-rider1)',
  rider2: 'var(--color-rider2)',

  // Fixed categorical palette for the power-component breakdown charts.
  aero: '#38bdf8',
  rollingResistance: '#fbbf24',
  wheelBearing: '#7570b3',
  gravity: '#fb7185',

  timeGap: 'var(--chart-time-gap)',
  elevationFill: 'var(--chart-elevation-fill)',
  elevationStroke: 'var(--chart-elevation-stroke)',
} as const;

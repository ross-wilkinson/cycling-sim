/**
 * Recharts renders plain SVG attributes, which don't resolve CSS custom
 * properties the way styled elements do — so chart colors can't just
 * reference the design tokens in index.css and have to be duplicated here
 * as literal hex values. Keep these in sync with index.css by hand.
 */
export const CHART_COLORS = {
  grid: '#242c3a',
  axis: '#98a2b5',
  tooltipBg: '#181e2a',
  tooltipBorder: '#242c3a',

  rider1: '#377eb8',
  rider2: '#fb923c',

  // Fixed categorical palette for the power-component breakdown charts.
  // These identify a physical quantity (aero drag, rolling resistance,
  // wheel-bearing friction, gravity), not a rider, so they stay constant
  // regardless of which rider's data is being viewed.
  aero: '#38bdf8',
  rollingResistance: '#fbbf24',
  wheelBearing: '#a78bfa',
  gravity: '#fb7185',

  timeGap: '#facc15',
  elevationFill: 'rgba(36, 44, 58, 0.55)',
  elevationStroke: '#5c6577',
} as const;

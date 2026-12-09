/**
 * Recharts renders plain SVG attributes, which don't resolve CSS custom
 * properties the way styled elements do — so chart colors are kept in sync
 * with the Apple Obsidian + Tour Yellow tokens in index.css.
 */
export const CHART_COLORS = {
  grid: '#2c2c2e',
  axis: '#a1a1a6',
  tooltipBg: '#1c1c1e',
  tooltipBorder: '#3a3a3c',

  rider1: '#1b9e77',
  rider2: '#d95f02',

  // Fixed categorical palette for the power-component breakdown charts.
  aero: '#38bdf8',
  rollingResistance: '#fbbf24',
  wheelBearing: '#7570b3',
  gravity: '#fb7185',

  timeGap: '#facc15',
  elevationFill: 'rgba(234, 179, 8, 0.22)',
  elevationStroke: '#eab308',
} as const;

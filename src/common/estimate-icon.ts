import template from './estimate-icon.svg' with { type: 'text' };

/**
 * Draws an estimate, such as "12m" or "10h+", in the gaps of a clock. Buttons in the address bar cannot have a badge.
 * The color and the opacity are those of Firefox's own icons in the address bar, in its default themes. The exact color
 * of other themes is unknown: theme.getCurrent() returns the light colors of a theme even when its dark ones are used.
 */
export function getEstimateIcon(estimate: string) {
  const value = estimate.replace(/[mh]/, '');
  const unit = estimate.includes('h') ? 'h' : 'm';
  const svg = template
    .replace('{value}', value)
    .replace('{unit}', unit)
    // Keeps longer numbers inside of the gap. Without a value, the text keeps its normal width.
    .replace('{width}', value.length > 1 ? '12' : '');
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

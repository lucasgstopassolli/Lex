export interface ClampConfig {
  minSize: number; // px
  maxSize: number; // px
  minViewport: number; // px
  maxViewport: number; // px
  rootFontSize: number; // px (default 16)
  unit: 'rem' | 'px';
}

export const DEFAULT_CLAMP_CONFIG: ClampConfig = {
  minSize: 18,
  maxSize: 48,
  minViewport: 375,
  maxViewport: 1440,
  rootFontSize: 16,
  unit: 'rem',
};

function round(n: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

export function buildClampCss(config: ClampConfig): string {
  const root = Math.max(1, config.rootFontSize || 16);
  const minVp = Math.max(1, config.minViewport);
  const maxVp = Math.max(minVp + 1, config.maxViewport);
  const minPx = Math.min(config.minSize, config.maxSize);
  const maxPx = Math.max(config.minSize, config.maxSize);

  const slope = (maxPx - minPx) / (maxVp - minVp);
  const interceptPx = minPx - slope * minVp;
  const vwPart = `${round(slope * 100, 3)}vw`;

  if (config.unit === 'px') {
    const sign = interceptPx >= 0 ? '+' : '-';
    const preferred = `${round(Math.abs(interceptPx), 2)}px ${sign} ${vwPart}`;
    const expr = interceptPx >= 0 ? preferred : `${vwPart} - ${round(Math.abs(interceptPx), 2)}px`;
    return `clamp(${round(minPx, 2)}px, ${expr}, ${round(maxPx, 2)}px)`;
  }

  const minRem = round(minPx / root, 3);
  const maxRem = round(maxPx / root, 3);
  const interceptRem = round(interceptPx / root, 3);
  const preferred =
    interceptRem >= 0
      ? `${interceptRem}rem + ${vwPart}`
      : `${vwPart} - ${Math.abs(interceptRem)}rem`;

  return `clamp(${minRem}rem, ${preferred}, ${maxRem}rem)`;
}

export function evaluateClampAtViewport(config: ClampConfig, viewportWidth: number): number {
  const minVp = Math.max(1, config.minViewport);
  const maxVp = Math.max(minVp + 1, config.maxViewport);
  const minPx = Math.min(config.minSize, config.maxSize);
  const maxPx = Math.max(config.minSize, config.maxSize);

  if (viewportWidth <= minVp) return minPx;
  if (viewportWidth >= maxVp) return maxPx;

  const t = (viewportWidth - minVp) / (maxVp - minVp);
  return round(minPx + t * (maxPx - minPx), 1);
}

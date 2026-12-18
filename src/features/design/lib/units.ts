export interface UnitConversionInput {
  px: number;
  baseFontSize: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface UnitConversionResult {
  px: number;
  rem: number;
  em: number;
  vw: number;
  vh: number;
  pt: number;
}

export const DEFAULT_UNIT_STATE: UnitConversionInput = {
  px: 16,
  baseFontSize: 16,
  viewportWidth: 1440,
  viewportHeight: 900,
};

export const COMMON_PX_SCALE = [4, 8, 12, 14, 16, 18, 20, 24, 32, 40, 48, 64] as const;

function round(n: number, decimals = 4): number {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

export function convertFromPx(input: UnitConversionInput): UnitConversionResult {
  const base = Math.max(1, input.baseFontSize || 16);
  const vwBase = Math.max(1, input.viewportWidth || 1440);
  const vhBase = Math.max(1, input.viewportHeight || 900);
  const px = Number.isFinite(input.px) ? input.px : 0;

  return {
    px: round(px, 2),
    rem: round(px / base, 4),
    em: round(px / base, 4),
    vw: round((px / vwBase) * 100, 4),
    vh: round((px / vhBase) * 100, 4),
    pt: round(px * 0.75, 2),
  };
}

export function toPxFromUnit(
  value: number,
  unit: 'px' | 'rem' | 'em' | 'vw' | 'vh',
  baseFontSize: number,
  viewportWidth: number,
  viewportHeight: number,
): number {
  if (!Number.isFinite(value)) return 0;
  const base = Math.max(1, baseFontSize || 16);
  if (unit === 'rem' || unit === 'em') return round(value * base, 2);
  if (unit === 'vw') return round((value / 100) * Math.max(1, viewportWidth || 1440), 2);
  if (unit === 'vh') return round((value / 100) * Math.max(1, viewportHeight || 900), 2);
  return round(value, 2);
}

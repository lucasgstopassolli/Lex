import { hexToRgb, type RgbColor } from './color';

export const WCAG_THRESHOLDS = {
  NORMAL_AA: 4.5,
  NORMAL_AAA: 7.0,
  LARGE_AA: 3.0,
  LARGE_AAA: 4.5,
} as const;

export type WcagLevel = 'AAA' | 'AA' | 'FAIL';

export interface ContrastEvaluation {
  ratio: number;
  formattedRatio: string;
  normal: WcagLevel;
  large: WcagLevel;
}

export function getRelativeLuminance({ r, g, b }: RgbColor): number {
  const [rs, gs, bs] = [r, g, b].map((channel) => {
    const v = channel / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }) as [number, number, number];

  return rs * 0.2126 + gs * 0.7152 + bs * 0.0722;
}

export function calculateContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return 1;

  const lum1 = getRelativeLuminance(rgb1);
  const lum2 = getRelativeLuminance(rgb2);

  return (Math.max(lum1, lum2) + 0.05) / (Math.min(lum1, lum2) + 0.05);
}

export function evaluateContrast(bgHex: string, fgHex: string): ContrastEvaluation {
  const ratio = calculateContrastRatio(bgHex, fgHex);

  const normal: WcagLevel =
    ratio >= WCAG_THRESHOLDS.NORMAL_AAA
      ? 'AAA'
      : ratio >= WCAG_THRESHOLDS.NORMAL_AA
        ? 'AA'
        : 'FAIL';

  const large: WcagLevel =
    ratio >= WCAG_THRESHOLDS.LARGE_AAA
      ? 'AAA'
      : ratio >= WCAG_THRESHOLDS.LARGE_AA
        ? 'AA'
        : 'FAIL';

  return {
    ratio,
    formattedRatio: `${ratio.toFixed(2)}:1`,
    normal,
    large,
  };
}

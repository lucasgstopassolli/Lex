import { describe, expect, it } from 'vitest';
import {
  calculateContrastRatio,
  evaluateContrast,
  suggestAccessibleForeground,
} from '@/features/design/lib/contrast';

describe('contrast WCAG 2.1', () => {
  it('calculates 21:1 for black on white', () => {
    const res = evaluateContrast('#000000', '#FFFFFF');
    expect(res.ratio).toBeCloseTo(21, 2);
    expect(res.formattedRatio).toBe('21.00:1');
    expect(res.normal).toBe('AAA');
    expect(res.large).toBe('AAA');
  });

  it('calculates ~4.48:1 for #777777 on #FFFFFF (FAIL normal, AA large)', () => {
    const res = evaluateContrast('#FFFFFF', '#777777');
    expect(res.ratio).toBeCloseTo(4.48, 2);
    expect(res.normal).toBe('FAIL');
    expect(res.large).toBe('AA');
  });

  it('returns 1 for invalid hex', () => {
    expect(calculateContrastRatio('invalid', '#FFFFFF')).toBe(1);
  });

  it('suggests an accessible foreground color meeting AA 4.5:1 when contrast fails', () => {
    const suggested = suggestAccessibleForeground('#FFFFFF', '#999999', 4.5);
    expect(suggested).not.toBeNull();
    expect(calculateContrastRatio('#FFFFFF', suggested!)).toBeGreaterThanOrEqual(4.5);
    expect(evaluateContrast('#FFFFFF', '#999999').ui).toBe('FAIL');
    expect(evaluateContrast('#FFFFFF', suggested!).ui).toBe('AA');
  });
});

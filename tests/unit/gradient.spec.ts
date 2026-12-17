import { describe, expect, it } from 'vitest';
import { buildGradientCss } from '@/features/design/lib/gradient';

describe('gradient generator', () => {
  it('builds linear gradient with angle', () => {
    expect(
      buildGradientCss({
        type: 'linear',
        angle: 135,
        color1: '#424AFF',
        color2: '#09078D',
      }),
    ).toBe('linear-gradient(135deg, #424aff, #09078d)');
  });

  it('builds radial gradient', () => {
    expect(
      buildGradientCss({
        type: 'radial',
        angle: 90,
        color1: '#424AFF',
        color2: '#09078D',
      }),
    ).toBe('radial-gradient(circle, #424aff, #09078d)');
  });
});

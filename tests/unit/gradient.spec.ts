import { describe, expect, it } from 'vitest';
import {
  buildGradientCss,
  buildGradientTailwind,
  generateHarmoniousGradient,
} from '@/features/design/lib/gradient';

describe('gradient generator', () => {
  it('builds linear multi-stop gradient sorted by position and converts semi-transparent stops to rgba', () => {
    const css = buildGradientCss({
      type: 'linear',
      angle: 135,
      stops: [
        { id: '2', color: '#09078D', position: 100, opacity: 50 },
        { id: '1', color: '#424AFF', position: 0, opacity: 100 },
        { id: '3', color: '#8B5CF6', position: 50, opacity: 100 },
      ],
    });

    expect(css).toBe('linear-gradient(135deg, #424aff 0%, #8b5cf6 50%, rgba(9, 7, 141, 0.5) 100%)');
    expect(buildGradientTailwind(css)).toBe(
      'bg-[linear-gradient(135deg,_#424aff_0%,_#8b5cf6_50%,_rgba(9,_7,_141,_0.5)_100%)]',
    );
  });

  it('builds radial gradient with shape and anchor position', () => {
    expect(
      buildGradientCss({
        type: 'radial',
        angle: 90,
        radialShape: 'ellipse',
        position: 'top left',
        stops: [
          { id: '1', color: '#424AFF', position: 0, opacity: 100 },
          { id: '2', color: '#09078D', position: 100, opacity: 100 },
        ],
      }),
    ).toBe('radial-gradient(ellipse at top left, #424aff 0%, #09078d 100%)');
  });

  it('builds repeating conic gradient and generates harmonious random gradients', () => {
    expect(
      buildGradientCss({
        type: 'conic',
        angle: 45,
        repeating: true,
        stops: [
          { id: '1', color: '#525BFF', position: 0, opacity: 100 },
          { id: '2', color: '#EC4899', position: 50, opacity: 100 },
        ],
      }),
    ).toBe('repeating-conic-gradient(from 45deg, #525bff 0%, #ec4899 50%)');

    const random = generateHarmoniousGradient();
    expect(random.stops.length).toBeGreaterThanOrEqual(2);
    expect(random.stops[0]?.color).toMatch(/^#[0-9A-F]{6}$/);
  });
});

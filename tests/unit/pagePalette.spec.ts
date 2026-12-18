import { describe, expect, it } from 'vitest';
import {
  aggregateRawColors,
  buildPaletteCssVariables,
  parseCssRgbWithAlpha,
  perceptualColorDistance,
} from '@/features/design/pagePalette.service';

describe('pagePalette.service', () => {
  it('parses rgb, rgba and hex strings and ignores transparent values', () => {
    expect(parseCssRgbWithAlpha('rgb(82, 91, 255)')).toEqual({ r: 82, g: 91, b: 255, a: 1 });
    expect(parseCssRgbWithAlpha('#525bff')).toEqual({ r: 82, g: 91, b: 255, a: 1 });
    expect(parseCssRgbWithAlpha('#0f0')).toEqual({ r: 0, g: 255, b: 0, a: 1 });
    expect(parseCssRgbWithAlpha('rgba(0, 0, 0, 0)')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it('merges multiple shades of white and near-black so similar tones do not repeat', () => {
    const dist = perceptualColorDistance({ r: 255, g: 255, b: 255 }, { r: 242, g: 246, b: 252 });
    expect(dist).toBeLessThan(95);

    const palette = aggregateRawColors([
      { cssColor: 'rgb(255, 255, 255)', role: 'background', weight: 50 },
      { cssColor: 'rgb(249, 250, 251)', role: 'background', weight: 20 },
      { cssColor: 'rgb(242, 246, 252)', role: 'text', weight: 15 },
      { cssColor: 'rgb(238, 238, 238)', role: 'border', weight: 10 },
      { cssColor: 'rgb(0, 0, 0)', role: 'text', weight: 40 },
      { cssColor: 'rgb(14, 14, 16)', role: 'background', weight: 12 },
      { cssColor: 'rgb(82, 91, 255)', role: 'accent', weight: 30 },
    ]);

    expect(palette).toHaveLength(3);
    expect(palette.map((c) => c.hex)).toEqual(['#FFFFFF', '#525BFF', '#000000']);
  });

  it('keeps the top 5 main colors first and lists all other distinct colors below', () => {
    const palette = aggregateRawColors([
      { cssColor: 'rgba(0, 0, 0, 0)', role: 'background', weight: 100 },
      { cssColor: 'rgb(255, 255, 255)', role: 'background', weight: 80 },
      { cssColor: 'rgb(17, 24, 39)', role: 'text', weight: 60 },
      { cssColor: 'rgb(107, 114, 128)', role: 'text', weight: 40 },
      { cssColor: 'rgb(209, 213, 219)', role: 'border', weight: 35 },
      { cssColor: 'rgb(82, 91, 255)', role: 'accent', weight: 28 },
      { cssColor: 'rgb(16, 185, 129)', role: 'accent', weight: 24 },
      { cssColor: 'rgb(245, 158, 11)', role: 'svg', weight: 18 },
      { cssColor: 'rgb(239, 68, 68)', role: 'svg', weight: 14 },
    ]);

    expect(palette.length).toBeGreaterThan(5);
    const topFiveHexes = palette.slice(0, 5).map((c) => c.hex);
    expect(topFiveHexes).toContain('#FFFFFF');
    expect(topFiveHexes).toContain('#111827');
    expect(topFiveHexes).toContain('#525BFF');
    expect(topFiveHexes).toContain('#10B981');

    // Remaining distinct colors are still present in the full listing
    const allHexes = palette.map((c) => c.hex);
    expect(allHexes).toContain('#F59E0B');
    expect(allHexes).toContain('#EF4444');

    const css = buildPaletteCssVariables(palette);
    expect(css).toContain(':root {');
    expect(css).toContain('--color-1:');
    expect(css).toContain(`--color-${palette.length}:`);
  });
});

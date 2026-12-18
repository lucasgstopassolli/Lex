import { describe, expect, it } from 'vitest';
import {
  formatHsl,
  formatRgb,
  generateColorShades,
  getApproximateColorName,
  hexToRgb,
  hsvToRgb,
  parseColorString,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from '@/features/design/lib/color';

describe('color math', () => {
  it('converts HEX <-> RGB accurately including 3-digit shorthand', () => {
    expect(hexToRgb('#424aff')).toEqual({ r: 66, g: 74, b: 255 });
    expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(rgbToHex({ r: 66, g: 74, b: 255 })).toBe('#424AFF');
  });

  it('converts HSV -> RGB -> HEX without drift for primary colors', () => {
    expect(rgbToHex(hsvToRgb(0, 100, 100))).toBe('#FF0000');
    expect(rgbToHex(hsvToRgb(120, 100, 100))).toBe('#00FF00');
    expect(rgbToHex(hsvToRgb(240, 100, 100))).toBe('#0000FF');
  });

  it('converts RGB -> HSL and formats strings', () => {
    const rgb = { r: 66, g: 74, b: 255 };
    const hsl = rgbToHsl(rgb);
    expect(formatRgb(rgb)).toBe('rgb(66, 74, 255)');
    expect(formatHsl(hsl)).toBe('hsl(237, 100%, 63%)');
  });

  it('parses HEX, RGB and HSL strings', () => {
    expect(parseColorString('#00ff88')).toEqual({ r: 0, g: 255, b: 136 });
    expect(parseColorString('rgb(10, 20, 30)')).toEqual({ r: 10, g: 20, b: 30 });
    expect(parseColorString('hsl(0, 100%, 50%)')).toEqual({ r: 255, g: 0, b: 0 });
    expect(parseColorString('not-a-color')).toBeNull();
  });

  it('round-trips RGB -> HSV -> RGB', () => {
    const orig = { r: 120, g: 133, b: 255 };
    const hsv = rgbToHsv(orig);
    expect(hsvToRgb(hsv.h, hsv.s, hsv.v)).toEqual(orig);
  });

  it('computes approximate color names and 5 shade variations', () => {
    expect(getApproximateColorName({ r: 242, g: 246, b: 252 })).toBe('White');
    expect(getApproximateColorName({ r: 5, g: 6, b: 10 })).toBe('Black');
    expect(getApproximateColorName({ r: 82, g: 91, b: 255 })).toBe('Blue');
    expect(getApproximateColorName({ r: 255, g: 0, b: 0 })).toBe('Red');

    const shades = generateColorShades({ r: 82, g: 91, b: 255 });
    expect(shades).toHaveLength(5);
    expect(shades[0]).toMatch(/^#[0-9A-F]{6}$/);
  });
});

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HsvColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = clamp(s, 0, 100) / 100;
  const vv = clamp(v, 0, 100) / 100;

  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = vv * (1 - ss);
  const q = vv * (1 - f * ss);
  const t = vv * (1 - (1 - f) * ss);

  let r = 0;
  let g = 0;
  let b = 0;

  switch (i % 6) {
    case 0:
      r = vv;
      g = t;
      b = p;
      break;
    case 1:
      r = q;
      g = vv;
      b = p;
      break;
    case 2:
      r = p;
      g = vv;
      b = t;
      break;
    case 3:
      r = p;
      g = q;
      b = vv;
      break;
    case 4:
      r = t;
      g = p;
      b = vv;
      break;
    case 5:
      r = vv;
      g = p;
      b = q;
      break;
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RgbColor | null {
  const cleaned = hex.trim().replace(/^#/, '');
  let expanded = cleaned;
  if (/^[a-f\d]{3}$/i.test(cleaned)) {
    expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const match = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(expanded);
  if (!match || !match[1] || !match[2] || !match[3]) return null;
  return {
    r: parseInt(match[1], 16),
    g: parseInt(match[2], 16),
    b: parseInt(match[3], 16),
  };
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function rgbToHsv({ r, g, b }: RgbColor): HsvColor {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;

  const v = max * 100;
  const s = max === 0 ? 0 : (d / max) * 100;
  let h = 0;

  if (max !== min) {
    if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
  }

  return { h, s, v };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = clamp(s, 0, 100) / 100;
  const ll = clamp(l, 0, 100) / 100;

  if (ss === 0) {
    const gray = Math.round(ll * 255);
    return { r: gray, g: gray, b: gray };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;

  return {
    r: Math.round(hue2rgb(p, q, hh + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hh) * 255),
    b: Math.round(hue2rgb(p, q, hh - 1 / 3) * 255),
  };
}

export function parseColorString(input: string): RgbColor | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // HEX
  if (/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(trimmed)) {
    return hexToRgb(trimmed);
  }

  // RGB: rgb(255, 0, 128)
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(trimmed);
  if (rgbMatch && rgbMatch[1] && rgbMatch[2] && rgbMatch[3]) {
    return {
      r: clamp(Number(rgbMatch[1]), 0, 255),
      g: clamp(Number(rgbMatch[2]), 0, 255),
      b: clamp(Number(rgbMatch[3]), 0, 255),
    };
  }

  // HSL: hsl(240, 100%, 50%)
  const hslMatch = /^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})%?\s*,\s*(\d{1,3})%?/.exec(trimmed);
  if (hslMatch && hslMatch[1] && hslMatch[2] && hslMatch[3]) {
    return hslToRgb({
      h: Number(hslMatch[1]),
      s: Number(hslMatch[2]),
      l: Number(hslMatch[3]),
    });
  }

  return null;
}

export function formatRgb(rgb: RgbColor): string {
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

export function formatHsl(hsl: HslColor): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

/**
 * Returns a clean human-readable approximate name for any RGB color
 * (e.g. "White", "Black", "Indigo", "Emerald", "Slate").
 */
export function getApproximateColorName(rgb: RgbColor): string {
  const { h, s, l } = rgbToHsl(rgb);

  if (l >= 96) return 'White';
  if (l <= 6) return 'Black';
  if (s <= 10) {
    if (l >= 80) return 'Light Gray';
    if (l >= 55) return 'Gray';
    if (l >= 28) return 'Slate';
    return 'Charcoal';
  }

  const prefix = l >= 78 ? 'Light ' : l <= 22 ? 'Dark ' : '';

  let base = 'Red';
  if (h < 12 || h >= 348) base = 'Red';
  else if (h < 32) base = 'Orange';
  else if (h < 50) base = 'Amber';
  else if (h < 68) base = 'Yellow';
  else if (h < 95) base = 'Lime';
  else if (h < 145) base = 'Green';
  else if (h < 172) base = 'Emerald';
  else if (h < 192) base = 'Cyan';
  else if (h < 215) base = 'Sky';
  else if (h < 238) base = 'Blue';
  else if (h < 262) base = 'Indigo';
  else if (h < 285) base = 'Violet';
  else if (h < 312) base = 'Purple';
  else if (h < 334) base = 'Pink';
  else base = 'Rose';

  return `${prefix}${base}`;
}

/**
 * Generates 5 balanced lightness variations (tints & shades) for a given RGB color.
 */
export function generateColorShades(rgb: RgbColor): string[] {
  const { h, s } = rgbToHsl(rgb);
  const lightnessStops = [88, 72, 56, 38, 22];
  return lightnessStops.map((l) => rgbToHex(hslToRgb({ h, s: Math.max(s, 8), l })));
}

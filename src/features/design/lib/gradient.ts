import { hexToRgb, hslToRgb, rgbToHex } from './color';

export type GradientType = 'linear' | 'radial' | 'conic';
export type RadialShape = 'circle' | 'ellipse';
export type GradientPosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top left'
  | 'top right'
  | 'bottom left'
  | 'bottom right';

export interface GradientStop {
  id: string;
  color: string;
  position: number; // 0..100
  opacity: number; // 0..100
}

export interface GradientConfig {
  type: GradientType;
  angle: number;
  radialShape?: RadialShape;
  position?: GradientPosition;
  repeating?: boolean;
  stops: GradientStop[];
}

export interface GradientPreset {
  id: string;
  name: string;
  type: GradientType;
  angle: number;
  stops: Array<{ color: string; position: number; opacity?: number }>;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'lex',
    name: 'Lex Indigo',
    type: 'linear',
    angle: 135,
    stops: [
      { color: '#525BFF', position: 0 },
      { color: '#292F99', position: 55 },
      { color: '#0B0E24', position: 100 },
    ],
  },
  {
    id: 'aurora',
    name: 'Aurora',
    type: 'linear',
    angle: 120,
    stops: [
      { color: '#10B981', position: 0 },
      { color: '#3B82F6', position: 50 },
      { color: '#8B5CF6', position: 100 },
    ],
  },
  {
    id: 'sunset',
    name: 'Sunset',
    type: 'linear',
    angle: 45,
    stops: [
      { color: '#FF5C36', position: 0 },
      { color: '#F59E0B', position: 52 },
      { color: '#EC4899', position: 100 },
    ],
  },
  {
    id: 'ocean',
    name: 'Oceanic',
    type: 'radial',
    angle: 135,
    stops: [
      { color: '#38BDF8', position: 0 },
      { color: '#1D4ED8', position: 58 },
      { color: '#0F172A', position: 100 },
    ],
  },
  {
    id: 'prism',
    name: 'Prisma',
    type: 'conic',
    angle: 45,
    stops: [
      { color: '#525BFF', position: 0 },
      { color: '#EC4899', position: 33 },
      { color: '#F59E0B', position: 66 },
      { color: '#525BFF', position: 100 },
    ],
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    type: 'linear',
    angle: 180,
    stops: [
      { color: '#27272A', position: 0 },
      { color: '#09090B', position: 100 },
    ],
  },
];

function formatStopColor(hex: string, opacity: number): string {
  const clampedOpacity = Math.max(0, Math.min(100, Math.round(opacity)));
  if (clampedOpacity >= 100) {
    return hex.toLowerCase();
  }
  const rgb = hexToRgb(hex);
  if (!rgb) return hex.toLowerCase();
  const alpha = Number((clampedOpacity / 100).toFixed(2));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function buildGradientCss(config: GradientConfig): string {
  const sortedStops = [...config.stops]
    .sort((a, b) => a.position - b.position)
    .map((stop) => {
      const pos = Math.max(0, Math.min(100, Math.round(stop.position)));
      return `${formatStopColor(stop.color, stop.opacity)} ${pos}%`;
    })
    .join(', ');

  const prefix = config.repeating ? 'repeating-' : '';
  const normalizedAngle = ((Math.round(config.angle) % 360) + 360) % 360;
  const pos = config.position ?? 'center';

  if (config.type === 'radial') {
    const shape = config.radialShape ?? 'circle';
    const shapeAndPos = pos === 'center' ? shape : `${shape} at ${pos}`;
    return `${prefix}radial-gradient(${shapeAndPos}, ${sortedStops})`;
  }

  if (config.type === 'conic') {
    const posPart = pos === 'center' ? '' : ` at ${pos}`;
    return `${prefix}conic-gradient(from ${normalizedAngle}deg${posPart}, ${sortedStops})`;
  }

  return `${prefix}linear-gradient(${normalizedAngle}deg, ${sortedStops})`;
}

export function buildGradientTailwind(cssValue: string): string {
  const escaped = cssValue.replace(/\s+/g, '_');
  return `bg-[${escaped}]`;
}

export function generateHarmoniousGradient(): {
  angle: number;
  stops: Array<{ color: string; position: number; opacity: number }>;
} {
  const baseHue = Math.floor(Math.random() * 360);
  const spread = 35 + Math.floor(Math.random() * 55);
  const stopCount = Math.random() > 0.45 ? 3 : 2;
  const angles = [45, 90, 120, 135, 160, 180, 225, 315];
  const angle = angles[Math.floor(Math.random() * angles.length)] ?? 135;

  if (stopCount === 2) {
    return {
      angle,
      stops: [
        {
          color: rgbToHex(hslToRgb({ h: baseHue, s: 82, l: 58 })),
          position: 0,
          opacity: 100,
        },
        {
          color: rgbToHex(hslToRgb({ h: (baseHue + spread) % 360, s: 76, l: 24 })),
          position: 100,
          opacity: 100,
        },
      ],
    };
  }

  return {
    angle,
    stops: [
      {
        color: rgbToHex(hslToRgb({ h: baseHue, s: 85, l: 56 })),
        position: 0,
        opacity: 100,
      },
      {
        color: rgbToHex(hslToRgb({ h: (baseHue + spread) % 360, s: 78, l: 48 })),
        position: 50,
        opacity: 100,
      },
      {
        color: rgbToHex(hslToRgb({ h: (baseHue + spread * 2) % 360, s: 72, l: 20 })),
        position: 100,
        opacity: 100,
      },
    ],
  };
}

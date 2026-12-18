import { hexToRgb } from './color';

export interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number; // 0..100
  inset: boolean;
}

export interface ShadowPreset {
  id: string;
  name: string;
  layers: Array<Omit<ShadowLayer, 'id'>>;
}

export const SHADOW_PRESETS: ShadowPreset[] = [
  {
    id: 'soft',
    name: 'Suave',
    layers: [
      { x: 0, y: 2, blur: 6, spread: -1, color: '#000000', opacity: 14, inset: false },
      { x: 0, y: 10, blur: 24, spread: -4, color: '#000000', opacity: 24, inset: false },
    ],
  },
  {
    id: 'elevated',
    name: 'Elevado',
    layers: [
      { x: 0, y: 4, blur: 10, spread: -2, color: '#000000', opacity: 22, inset: false },
      { x: 0, y: 20, blur: 40, spread: -8, color: '#000000', opacity: 38, inset: false },
    ],
  },
  {
    id: 'editorial',
    name: 'Editorial',
    layers: [
      { x: 6, y: 6, blur: 0, spread: 0, color: '#525BFF', opacity: 85, inset: false },
    ],
  },
  {
    id: 'glow',
    name: 'Glow',
    layers: [
      { x: 0, y: 0, blur: 24, spread: 0, color: '#525BFF', opacity: 45, inset: false },
      { x: 0, y: 0, blur: 60, spread: -6, color: '#525BFF', opacity: 30, inset: false },
    ],
  },
  {
    id: 'inner',
    name: 'Interno',
    layers: [
      { x: 0, y: 2, blur: 10, spread: 0, color: '#000000', opacity: 45, inset: true },
    ],
  },
];

export function buildShadowValue(layers: ShadowLayer[]): string {
  if (layers.length === 0) return 'none';
  return layers
    .map((layer) => {
      const rgb = hexToRgb(layer.color) ?? { r: 0, g: 0, b: 0 };
      const alpha = Number((Math.max(0, Math.min(100, layer.opacity)) / 100).toFixed(2));
      const prefix = layer.inset ? 'inset ' : '';
      return `${prefix}${layer.x}px ${layer.y}px ${layer.blur}px ${layer.spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
    })
    .join(', ');
}

export function buildShadowTailwind(shadowValue: string): string {
  return `shadow-[${shadowValue.replace(/\s+/g, '_')}]`;
}

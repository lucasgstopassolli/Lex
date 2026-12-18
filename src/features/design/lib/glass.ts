import { hexToRgb } from './color';

export interface GlassConfig {
  blur: number; // 0..40 px
  opacity: number; // 0..80 %
  saturation: number; // 100..220 %
  borderOpacity: number; // 0..60 %
  tintColor: string; // HEX
}

export const DEFAULT_GLASS_CONFIG: GlassConfig = {
  blur: 16,
  opacity: 16,
  saturation: 160,
  borderOpacity: 20,
  tintColor: '#FFFFFF',
};

export interface GlassPreset {
  id: string;
  name: string;
  config: GlassConfig;
}

export const GLASS_PRESETS: GlassPreset[] = [
  {
    id: 'light',
    name: 'Claro',
    config: { blur: 16, opacity: 16, saturation: 160, borderOpacity: 22, tintColor: '#FFFFFF' },
  },
  {
    id: 'dark',
    name: 'Escuro',
    config: { blur: 18, opacity: 45, saturation: 140, borderOpacity: 16, tintColor: '#070911' },
  },
  {
    id: 'indigo',
    name: 'Índigo',
    config: { blur: 20, opacity: 24, saturation: 180, borderOpacity: 28, tintColor: '#525BFF' },
  },
  {
    id: 'crystal',
    name: 'Cristal',
    config: { blur: 8, opacity: 8, saturation: 200, borderOpacity: 35, tintColor: '#E2E8F0' },
  },
];

export function buildGlassStyles(config: GlassConfig): {
  background: string;
  backdropFilter: string;
  border: string;
  cssBlock: string;
  tailwindClasses: string;
} {
  const rgb = hexToRgb(config.tintColor) ?? { r: 255, g: 255, b: 255 };
  const alpha = Number((Math.max(0, Math.min(100, config.opacity)) / 100).toFixed(2));
  const borderAlpha = Number((Math.max(0, Math.min(100, config.borderOpacity)) / 100).toFixed(2));

  const background = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
  const backdropFilter = `blur(${config.blur}px) saturate(${config.saturation}%)`;
  const border = `1px solid rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${borderAlpha})`;

  const cssBlock = [
    `background: ${background};`,
    `backdrop-filter: ${backdropFilter};`,
    `-webkit-backdrop-filter: ${backdropFilter};`,
    `border: ${border};`,
  ].join('\n');

  const tailwindClasses = `bg-[${background.replace(/\s+/g, '')}] backdrop-blur-[${config.blur}px] backdrop-saturate-[${config.saturation}%] border border-[rgba(${rgb.r},${rgb.g},${rgb.b},${borderAlpha})]`;

  return { background, backdropFilter, border, cssBlock, tailwindClasses };
}

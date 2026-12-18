import { describe, expect, it } from 'vitest';
import { buildShadowTailwind, buildShadowValue } from '@/features/design/lib/shadow';
import { buildClampCss, evaluateClampAtViewport } from '@/features/design/lib/clamp';
import { buildGlassStyles, DEFAULT_GLASS_CONFIG } from '@/features/design/lib/glass';
import { convertFromPx, toPxFromUnit } from '@/features/design/lib/units';
import { buildTypographyCss, cleanPrimaryFontFamily } from '@/features/design/pageTypography.service';

describe('design CSS generators & helpers', () => {
  it('builds multi-layer box-shadow CSS and Tailwind class', () => {
    const val = buildShadowValue([
      { id: '1', x: 0, y: 4, blur: 10, spread: -2, color: '#000000', opacity: 20, inset: false },
      { id: '2', x: 0, y: 2, blur: 6, spread: 0, color: '#525BFF', opacity: 50, inset: true },
    ]);
    expect(val).toBe(
      '0px 4px 10px -2px rgba(0, 0, 0, 0.2), inset 0px 2px 6px 0px rgba(82, 91, 255, 0.5)',
    );
    expect(buildShadowTailwind(val)).toContain('shadow-[');
  });

  it('computes fluid clamp() formula and evaluates exact viewport sizes', () => {
    const cfg = {
      minSize: 16,
      maxSize: 48,
      minViewport: 400,
      maxViewport: 1200,
      rootFontSize: 16,
      unit: 'rem' as const,
    };
    const css = buildClampCss(cfg);
    expect(css).toContain('clamp(1rem,');
    expect(css).toContain('4vw');
    expect(css).toContain('3rem)');
    expect(evaluateClampAtViewport(cfg, 400)).toBe(16);
    expect(evaluateClampAtViewport(cfg, 800)).toBe(32);
    expect(evaluateClampAtViewport(cfg, 1200)).toBe(48);
  });

  it('builds glassmorphism CSS block and Tailwind utilities', () => {
    const res = buildGlassStyles(DEFAULT_GLASS_CONFIG);
    expect(res.cssBlock).toContain('backdrop-filter: blur(16px) saturate(160%);');
    expect(res.tailwindClasses).toContain('backdrop-blur-[16px]');
  });

  it('converts CSS units bidirectionally', () => {
    const res = convertFromPx({
      px: 32,
      baseFontSize: 16,
      viewportWidth: 1600,
      viewportHeight: 800,
    });
    expect(res.rem).toBe(2);
    expect(res.vw).toBe(2);
    expect(res.vh).toBe(4);
    expect(toPxFromUnit(2, 'rem', 16, 1600, 800)).toBe(32);
    expect(toPxFromUnit(5, 'vw', 16, 1600, 800)).toBe(80);
  });

  it('cleans font families and formats typography CSS', () => {
    expect(cleanPrimaryFontFamily('"Montserrat", Arial, sans-serif')).toBe('Montserrat');
    const css = buildTypographyCss({
      tag: 'h1',
      label: 'H1',
      fontFamily: 'Montserrat',
      fontSize: '42px',
      fontWeight: '700',
      lineHeight: '48px',
      letterSpacing: '-0.5px',
      sampleText: 'Título',
    });
    expect(css).toContain('font-family: "Montserrat", sans-serif;');
    expect(css).toContain('letter-spacing: -0.5px;');
  });
});

import { executeInTab } from '@/shared/chrome/tabs';
import {
  formatHsl,
  formatRgb,
  getApproximateColorName,
  rgbToHex,
  rgbToHsl,
  type RgbColor,
} from './lib/color';
import { getRelativeLuminance } from './lib/contrast';

export type PageColorRole = 'background' | 'text' | 'border' | 'svg' | 'accent';

export interface RawColorSample {
  cssColor: string;
  role: PageColorRole;
  weight?: number;
}

export interface PagePaletteColor {
  hex: string;
  rgb: string;
  hsl: string;
  name: string;
  count: number;
  weight: number;
  percentage: number;
  primaryRole: PageColorRole;
  roles: PageColorRole[];
  isLight: boolean;
}

interface ExactBucket {
  hex: string;
  rgb: RgbColor;
  saturation: number;
  lightness: number;
  count: number;
  weight: number;
  score: number;
  roles: Set<PageColorRole>;
  roleWeights: Map<PageColorRole, number>;
}

interface ColorCluster {
  leader: ExactBucket;
  count: number;
  weight: number;
  score: number;
  roles: Set<PageColorRole>;
  roleWeights: Map<PageColorRole, number>;
}

const GENERAL_SIMILARITY_DISTANCE = 58;
const NEAR_WHITE_SIMILARITY_DISTANCE = 95;
const NEAR_BLACK_SIMILARITY_DISTANCE = 80;
const TOP_MAIN_COUNT = 5;

export function parseCssRgbWithAlpha(raw: string): (RgbColor & { a: number }) | null {
  const trimmed = raw.trim();

  // Support #RGB or #RRGGBB (e.g. from <meta name="theme-color">)
  const hexMatch = /^#([a-f\d]{3}|[a-f\d]{6})$/i.exec(trimmed);
  if (hexMatch && hexMatch[1]) {
    const h =
      hexMatch[1].length === 3
        ? hexMatch[1]
            .split('')
            .map((c) => c + c)
            .join('')
        : hexMatch[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }

  const match =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d*(?:\.\d+)?%?))?\s*\)$/i.exec(
      trimmed,
    );
  if (!match || !match[1] || !match[2] || !match[3]) return null;

  let alpha = 1;
  if (match[4] !== undefined && match[4] !== '') {
    alpha = match[4].endsWith('%') ? parseFloat(match[4]) / 100 : parseFloat(match[4]);
  }

  return {
    r: Math.round(Number(match[1])),
    g: Math.round(Number(match[2])),
    b: Math.round(Number(match[3])),
    a: Number.isNaN(alpha) ? 1 : alpha,
  };
}

/**
 * Redmean perceptual RGB color distance (0 = identical, ~765 = black vs white).
 */
export function perceptualColorDistance(a: RgbColor, b: RgbColor): number {
  const rmean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    ((512 + rmean) * dr * dr) / 256 + 4 * dg * dg + ((767 - rmean) * db * db) / 256,
  );
}

function isNearWhite(saturation: number, lightness: number): boolean {
  return lightness >= 89 && saturation <= 24;
}

function isNearBlack(saturation: number, lightness: number): boolean {
  return lightness <= 13 && saturation <= 24;
}

function isNeutralColor(saturation: number, lightness: number): boolean {
  return saturation <= 12 || lightness >= 94 || lightness <= 7;
}

/**
 * Determines whether two colors are perceptually too similar to appear separately.
 * Applies stricter deduplication to near-white and near-black tones so multiple
 * shades of white or black don't repeat in the palette.
 */
export function areColorsTooSimilar(
  a: { rgb: RgbColor; saturation: number; lightness: number },
  b: { rgb: RgbColor; saturation: number; lightness: number },
): boolean {
  const dist = perceptualColorDistance(a.rgb, b.rgb);

  if (isNearWhite(a.saturation, a.lightness) && isNearWhite(b.saturation, b.lightness)) {
    return dist < NEAR_WHITE_SIMILARITY_DISTANCE;
  }

  if (isNearBlack(a.saturation, a.lightness) && isNearBlack(b.saturation, b.lightness)) {
    return dist < NEAR_BLACK_SIMILARITY_DISTANCE;
  }

  return dist < GENERAL_SIMILARITY_DISTANCE;
}

function getPrimaryRole(roleWeights: Map<PageColorRole, number>): PageColorRole {
  let bestRole: PageColorRole = 'background';
  let bestWeight = -1;
  for (const [role, w] of roleWeights.entries()) {
    if (w > bestWeight) {
      bestWeight = w;
      bestRole = role;
    }
  }
  return bestRole;
}

export function aggregateRawColors(
  samples: RawColorSample[],
  maxColors?: number,
): PagePaletteColor[] {
  const exactMap = new Map<string, ExactBucket>();

  for (const sample of samples) {
    const parsed = parseCssRgbWithAlpha(sample.cssColor);
    if (!parsed || parsed.a <= 0.08) continue;

    const rgb: RgbColor = { r: parsed.r, g: parsed.g, b: parsed.b };
    const hex = rgbToHex(rgb);
    const sampleWeight = Math.max(0.1, (sample.weight ?? 1) * parsed.a);

    const existing = exactMap.get(hex);
    if (existing) {
      existing.count += 1;
      existing.weight += sampleWeight;
      existing.roles.add(sample.role);
      existing.roleWeights.set(
        sample.role,
        (existing.roleWeights.get(sample.role) ?? 0) + sampleWeight,
      );
    } else {
      const hsl = rgbToHsl(rgb);
      const roleWeights = new Map<PageColorRole, number>([[sample.role, sampleWeight]]);
      exactMap.set(hex, {
        hex,
        rgb,
        saturation: hsl.s,
        lightness: hsl.l,
        count: 1,
        weight: sampleWeight,
        score: 0,
        roles: new Set([sample.role]),
        roleWeights,
      });
    }
  }

  // Compute prominence score: visual weight + gentle chroma boost for brand/accent colors
  const buckets = Array.from(exactMap.values());
  for (const b of buckets) {
    const isChromatic = b.saturation >= 22 && b.lightness >= 14 && b.lightness <= 86;
    const chromaBoost = isChromatic ? 1 + (b.saturation / 100) * 0.9 : 1;
    const accentBoost = b.roles.has('accent') ? 1.35 : 1;
    b.score = b.weight * chromaBoost * accentBoost;
  }

  buckets.sort((a, b) => b.score - a.score);

  // Cluster perceptually similar colors into their strongest representative
  const clusters: ColorCluster[] = [];
  for (const bucket of buckets) {
    const match = clusters.find((c) => areColorsTooSimilar(c.leader, bucket));
    if (match) {
      match.count += bucket.count;
      match.weight += bucket.weight;
      match.score += bucket.score;
      for (const role of bucket.roles) {
        match.roles.add(role);
      }
      for (const [role, w] of bucket.roleWeights.entries()) {
        match.roleWeights.set(role, (match.roleWeights.get(role) ?? 0) + w);
      }
    } else {
      clusters.push({
        leader: bucket,
        count: bucket.count,
        weight: bucket.weight,
        score: bucket.score,
        roles: new Set(bucket.roles),
        roleWeights: new Map(bucket.roleWeights),
      });
    }
  }

  clusters.sort((a, b) => b.score - a.score);

  // Order so the first 5 (TOP_MAIN_COUNT) balance neutrals and chromatic brand colors,
  // followed by every other distinct color found on the page.
  const hasChromaticCandidates = clusters.some(
    (c) => !isNeutralColor(c.leader.saturation, c.leader.lightness),
  );
  const maxNeutralsInTop = hasChromaticCandidates ? 3 : TOP_MAIN_COUNT;

  const topFive: ColorCluster[] = [];
  let neutralCount = 0;

  for (const cluster of clusters) {
    if (topFive.length >= TOP_MAIN_COUNT) break;
    const neutral = isNeutralColor(cluster.leader.saturation, cluster.leader.lightness);
    if (neutral && neutralCount >= maxNeutralsInTop) continue;
    topFive.push(cluster);
    if (neutral) neutralCount += 1;
  }

  // Backfill top 5 if needed
  if (topFive.length < TOP_MAIN_COUNT) {
    for (const cluster of clusters) {
      if (topFive.length >= TOP_MAIN_COUNT) break;
      if (topFive.includes(cluster)) continue;
      topFive.push(cluster);
    }
  }

  const remaining = clusters.filter((c) => !topFive.includes(c));
  const ordered = [...topFive, ...remaining];
  const limited = maxColors !== undefined ? ordered.slice(0, maxColors) : ordered;

  const totalWeight = limited.reduce((sum, c) => sum + c.weight, 0) || 1;

  return limited.map((cluster) => {
    const rgb = cluster.leader.rgb;
    const hsl = rgbToHsl(rgb);
    return {
      hex: cluster.leader.hex,
      rgb: formatRgb(rgb),
      hsl: formatHsl(hsl),
      name: getApproximateColorName(rgb),
      count: cluster.count,
      weight: Math.round(cluster.weight * 10) / 10,
      percentage: Math.round((cluster.weight / totalWeight) * 100),
      primaryRole: getPrimaryRole(cluster.roleWeights),
      roles: Array.from(cluster.roles),
      isLight: getRelativeLuminance(rgb) > 0.42,
    };
  });
}

export function buildPaletteCssVariables(colors: PagePaletteColor[]): string {
  const lines = colors.map(
    (c, idx) =>
      `  --color-${idx + 1}: ${c.hex}; /* ${c.name} (${c.percentage > 0 ? `${c.percentage}%` : '<1%'}) */`,
  );
  return `:root {\n${lines.join('\n')}\n}`;
}

export async function extractPagePalette(tabId: number): Promise<PagePaletteColor[]> {
  const rawSamples = await executeInTab<RawColorSample[]>({
    tabId,
    func: () => {
      const samples: Array<{
        cssColor: string;
        role: 'background' | 'text' | 'border' | 'svg' | 'accent';
        weight: number;
      }> = [];

      // Canvas helper to normalize CSS Color 4 formats (oklch, color(srgb ...), hsl, named) into rgba()
      let colorCtx: CanvasRenderingContext2D | null = null;
      const normalizedCache = new Map<string, string | null>();
      const normalizeColor = (raw: string): string | null => {
        const trimmed = raw.trim();
        if (
          !trimmed ||
          trimmed === 'transparent' ||
          trimmed === 'none' ||
          trimmed === 'rgba(0, 0, 0, 0)'
        ) {
          return null;
        }
        if (/^rgba?\(/i.test(trimmed) || /^#[a-f\d]{3,6}$/i.test(trimmed)) {
          return trimmed;
        }
        if (normalizedCache.has(trimmed)) {
          return normalizedCache.get(trimmed) ?? null;
        }
        try {
          if (!colorCtx) {
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            colorCtx = canvas.getContext('2d', { willReadFrequently: true });
          }
          if (!colorCtx) return null;
          colorCtx.clearRect(0, 0, 1, 1);
          colorCtx.fillStyle = '#000000';
          colorCtx.fillStyle = trimmed;
          colorCtx.fillRect(0, 0, 1, 1);
          const data = colorCtx.getImageData(0, 0, 1, 1).data;
          const a = (data[3] ?? 0) / 255;
          const res = a <= 0.05 ? null : `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a.toFixed(3)})`;
          normalizedCache.set(trimmed, res);
          return res;
        } catch {
          normalizedCache.set(trimmed, null);
          return null;
        }
      };

      const pushColor = (
        raw: string | null | undefined,
        role: 'background' | 'text' | 'border' | 'svg' | 'accent',
        weight: number,
      ) => {
        if (!raw) return;
        const norm = normalizeColor(raw);
        if (norm) {
          samples.push({ cssColor: norm, role, weight });
        }
      };

      // Extract color stops from CSS gradients (linear-gradient, radial-gradient, conic-gradient)
      const gradientColorRegex =
        /(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]+\)|#[a-f\d]{3,6}\b/gi;
      const extractGradientColors = (bgImage: string, weight: number) => {
        if (!bgImage || bgImage === 'none' || !bgImage.includes('gradient(')) return;
        const matches = bgImage.match(gradientColorRegex);
        if (!matches) return;
        for (const m of matches) {
          pushColor(m, 'accent', weight);
        }
      };

      // 1. Theme color meta tag (strong brand signal)
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      const themeContent = themeMeta?.getAttribute('content')?.trim();
      if (themeContent) {
        pushColor(themeContent, 'accent', 40);
      }

      // 2. Document canvas (html & body)
      const rootNodes = [document.documentElement, document.body];
      for (const node of rootNodes) {
        if (!node) continue;
        const rootStyle = window.getComputedStyle(node);
        pushColor(rootStyle.backgroundColor, 'background', 55);
        extractGradientColors(rootStyle.backgroundImage, 30);
      }

      const interactiveTags = new Set(['A', 'BUTTON', 'HEADER', 'NAV', 'H1', 'H2', 'LABEL']);
      const skipTags = new Set([
        'SCRIPT',
        'STYLE',
        'META',
        'LINK',
        'HEAD',
        'NOSCRIPT',
        'BR',
        'HR',
        'TITLE',
        'SOURCE',
        'TRACK',
      ]);

      // Scan entire document.body (skipping <head>) with even stride if > 6000 nodes
      const bodyElements = document.body ? document.body.querySelectorAll('*') : [];
      const total = bodyElements.length;
      const maxNodes = 6000;
      const step = total > maxNodes ? Math.ceil(total / maxNodes) : 1;

      for (let i = 0; i < total; i += step) {
        const el = bodyElements[i];
        if (!el || skipTags.has(el.tagName)) continue;

        const style = window.getComputedStyle(el);
        // Do NOT skip opacity: 0 so scroll-animated elements below the fold are still captured
        if (style.display === 'none' || style.visibility === 'hidden') {
          continue;
        }

        // SVG gradient <stop> elements have 0x0 bounding rect, so sample them before the rect check
        if (el instanceof SVGElement && el.tagName.toLowerCase() === 'stop') {
          if (style.stopColor) {
            pushColor(style.stopColor, 'svg', 10);
          }
          continue;
        }

        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;

        const area = Math.min(rect.width * rect.height, 400000);
        const areaScore = Math.max(1, Math.sqrt(area) / 12);
        const isInteractive =
          interactiveTags.has(el.tagName) ||
          el.getAttribute('role') === 'button' ||
          style.cursor === 'pointer';

        // Background color & gradients
        pushColor(
          style.backgroundColor,
          isInteractive ? 'accent' : 'background',
          areaScore * (isInteractive ? 2.2 : 1.4),
        );
        extractGradientColors(style.backgroundImage, areaScore * 1.6);

        // Pseudo-elements ::before and ::after (commonly used for pills, badges, buttons)
        for (const pseudo of ['::before', '::after'] as const) {
          const pStyle = window.getComputedStyle(el, pseudo);
          if (pStyle.content && pStyle.content !== 'none' && pStyle.content !== 'normal') {
            pushColor(pStyle.backgroundColor, 'accent', Math.min(areaScore, 14) * 1.3);
            extractGradientColors(pStyle.backgroundImage, Math.min(areaScore, 14) * 1.2);
          }
        }

        // Text color: only sample elements with direct visible text to avoid counting empty wrappers
        let hasDirectText = false;
        for (let c = 0; c < el.childNodes.length; c++) {
          const child = el.childNodes[c];
          if (child && child.nodeType === 3 && child.textContent && child.textContent.trim()) {
            hasDirectText = true;
            break;
          }
        }
        if (hasDirectText) {
          pushColor(
            style.color,
            isInteractive ? 'accent' : 'text',
            Math.min(areaScore, 14) * (isInteractive ? 1.4 : 1),
          );
        }

        // Visible border (check any side)
        if (
          style.borderTopWidth !== '0px' &&
          style.borderTopStyle !== 'none' &&
          style.borderTopColor
        ) {
          pushColor(style.borderTopColor, 'border', Math.min(areaScore, 8) * 0.55);
        } else if (
          style.borderBottomWidth !== '0px' &&
          style.borderBottomStyle !== 'none' &&
          style.borderBottomColor
        ) {
          pushColor(style.borderBottomColor, 'border', Math.min(areaScore, 8) * 0.55);
        }

        // SVG fills & strokes
        if (el instanceof SVGElement) {
          if (style.fill && style.fill !== 'none' && !style.fill.startsWith('url(')) {
            pushColor(style.fill, 'svg', Math.min(areaScore, 16) * 1.35);
          }
          if (style.stroke && style.stroke !== 'none' && !style.stroke.startsWith('url(')) {
            pushColor(style.stroke, 'svg', Math.min(areaScore, 12) * 0.9);
          }
        }
      }

      return samples;
    },
  });

  if (!rawSamples) return [];
  return aggregateRawColors(rawSamples);
}

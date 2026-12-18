import { executeInTab } from '@/shared/chrome/tabs';

export interface TypographyEntry {
  tag: string;
  label: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  letterSpacing: string;
  sampleText: string;
}

export interface PageTypographyReport {
  families: Array<{ name: string; weights: string[]; count: number }>;
  scale: TypographyEntry[];
}

export function cleanPrimaryFontFamily(raw: string): string {
  const first = raw.split(',')[0]?.trim() ?? '';
  return first.replace(/^["']|["']$/g, '') || 'system-ui';
}

export function buildTypographyCss(entry: TypographyEntry): string {
  const lines = [
    `font-family: "${entry.fontFamily}", sans-serif;`,
    `font-size: ${entry.fontSize};`,
    `font-weight: ${entry.fontWeight};`,
    `line-height: ${entry.lineHeight};`,
  ];
  if (entry.letterSpacing && entry.letterSpacing !== 'normal' && entry.letterSpacing !== '0px') {
    lines.push(`letter-spacing: ${entry.letterSpacing};`);
  }
  return lines.join('\n');
}

export async function extractPageTypography(tabId: number): Promise<PageTypographyReport> {
  const result = await executeInTab<PageTypographyReport>({
    tabId,
    func: () => {
      const cleanFont = (raw: string): string => {
        const first = raw.split(',')[0]?.trim() ?? '';
        return first.replace(/^["']|["']$/g, '') || 'system-ui';
      };

      const familyMap = new Map<string, { weights: Set<string>; count: number }>();
      const targetSelectors: Array<{ selector: string; tag: string; label: string }> = [
        { selector: 'h1', tag: 'h1', label: 'H1' },
        { selector: 'h2', tag: 'h2', label: 'H2' },
        { selector: 'h3', tag: 'h3', label: 'H3' },
        { selector: 'h4', tag: 'h4', label: 'H4' },
        { selector: 'p', tag: 'p', label: 'Corpo (p)' },
        { selector: 'a', tag: 'a', label: 'Link (a)' },
        { selector: 'button', tag: 'button', label: 'Botão' },
      ];

      const scale: TypographyEntry[] = [];
      const seenKeys = new Set<string>();

      // Collect representative scale entries
      for (const item of targetSelectors) {
        const nodes = document.querySelectorAll(item.selector);
        for (let i = 0; i < Math.min(nodes.length, 25); i++) {
          const el = nodes[i];
          if (!el) continue;
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          const text = el.textContent?.trim().replace(/\s+/g, ' ') ?? '';
          if (!text) continue;

          const fontFamily = cleanFont(style.fontFamily);
          const key = `${item.tag}|${fontFamily}|${style.fontSize}|${style.fontWeight}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);

          scale.push({
            tag: item.tag,
            label: item.label,
            fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing,
            sampleText: text.slice(0, 48),
          });
          break;
        }
      }

      // Scan body text nodes to count families & weights
      const allTextEls = document.querySelectorAll('h1, h2, h3, h4, h5, h6, p, a, button, li, span');
      const limit = Math.min(allTextEls.length, 1200);
      for (let i = 0; i < limit; i++) {
        const el = allTextEls[i];
        if (!el) continue;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const family = cleanFont(style.fontFamily);
        const existing = familyMap.get(family);
        if (existing) {
          existing.count += 1;
          existing.weights.add(style.fontWeight);
        } else {
          familyMap.set(family, { weights: new Set([style.fontWeight]), count: 1 });
        }
      }

      const families = Array.from(familyMap.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 8)
        .map(([name, info]) => ({
          name,
          weights: Array.from(info.weights).sort((a, b) => Number(a) - Number(b)),
          count: info.count,
        }));

      return { families, scale };
    },
  });

  return result ?? { families: [], scale: [] };
}

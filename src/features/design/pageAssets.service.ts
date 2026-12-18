import { executeInTab } from '@/shared/chrome/tabs';

export interface ExtractedSvgAsset {
  id: string;
  markup: string;
  width: number;
  height: number;
  previewDataUrl: string;
}

export interface ExtractedImageAsset {
  id: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  format: string;
}

export interface PageAssetsResult {
  svgs: ExtractedSvgAsset[];
  images: ExtractedImageAsset[];
}

export async function extractPageAssets(tabId: number): Promise<PageAssetsResult> {
  const result = await executeInTab<PageAssetsResult>({
    tabId,
    func: () => {
      const svgs: ExtractedSvgAsset[] = [];
      const seenSvg = new Set<string>();

      const svgEls = document.querySelectorAll('svg');
      for (let i = 0; i < Math.min(svgEls.length, 120); i++) {
        const el = svgEls[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const width = Math.round(rect.width || Number(el.getAttribute('width')) || 0);
        const height = Math.round(rect.height || Number(el.getAttribute('height')) || 0);
        if (width < 8 && height < 8) continue;

        const clone = el.cloneNode(true) as SVGElement;
        if (!clone.getAttribute('xmlns')) {
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        }
        const markup = clone.outerHTML.trim();
        if (!markup || markup.length > 50000 || seenSvg.has(markup)) continue;
        seenSvg.add(markup);

        const encoded = encodeURIComponent(markup)
          .replace(/'/g, '%27')
          .replace(/"/g, '%22');
        svgs.push({
          id: `svg-${svgs.length + 1}`,
          markup,
          width,
          height,
          previewDataUrl: `data:image/svg+xml,${encoded}`,
        });

        if (svgs.length >= 40) break;
      }

      const images: ExtractedImageAsset[] = [];
      const seenSrc = new Set<string>();

      const imgEls = document.querySelectorAll('img');
      for (let i = 0; i < Math.min(imgEls.length, 150); i++) {
        const img = imgEls[i];
        if (!img) continue;
        const src = img.currentSrc || img.src;
        if (!src || src.startsWith('data:image/gif;base64,R0lGODlhAQAB') || seenSrc.has(src)) {
          continue;
        }
        const width = img.naturalWidth || Math.round(img.getBoundingClientRect().width);
        const height = img.naturalHeight || Math.round(img.getBoundingClientRect().height);
        if (width < 12 && height < 12) continue;

        seenSrc.add(src);
        let format = 'IMG';
        if (src.startsWith('data:image/')) {
          format = (src.slice(11).split(';')[0] ?? 'IMG').toUpperCase().replace('SVG+XML', 'SVG');
        } else {
          const cleanPath = src.split('?')[0]?.split('#')[0] ?? '';
          const ext = cleanPath.split('.').pop()?.toUpperCase();
          if (ext && ext.length <= 5) format = ext;
        }

        images.push({
          id: `img-${images.length + 1}`,
          src,
          alt: img.alt?.trim() || '',
          width,
          height,
          format,
        });

        if (images.length >= 40) break;
      }

      return { svgs, images };
    },
  });

  return result ?? { svgs: [], images: [] };
}

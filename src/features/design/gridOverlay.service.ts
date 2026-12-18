import { executeInTab } from '@/shared/chrome/tabs';

export interface GridOverlayConfig {
  columns: number;
  maxWidth: number; // 0 means 100%
  gutter: number;
  margin: number;
  color: string;
  opacity: number; // 4..40
  baseline: number; // 0 = off, else px (e.g. 8 or 16)
}

export const DEFAULT_GRID_CONFIG: GridOverlayConfig = {
  columns: 12,
  maxWidth: 1280,
  gutter: 24,
  margin: 24,
  color: '#FF3B5C',
  opacity: 12,
  baseline: 0,
};

export async function getGridOverlayStatus(tabId: number): Promise<boolean> {
  const active = await executeInTab<boolean>({
    tabId,
    func: () => Boolean(document.getElementById('lex-grid-overlay-root')),
  });
  return Boolean(active);
}

export async function applyGridOverlay(tabId: number, config: GridOverlayConfig): Promise<boolean> {
  const applied = await executeInTab<boolean, [GridOverlayConfig]>({
    tabId,
    args: [config],
    func: (cfg) => {
      const ID = 'lex-grid-overlay-root';
      const existing = document.getElementById(ID);
      if (existing) existing.remove();

      const root = document.createElement('div');
      root.id = ID;
      root.setAttribute('aria-hidden', 'true');
      Object.assign(root.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '2147483645',
        pointerEvents: 'none',
        display: 'flex',
        justifyContent: 'center',
      });

      const hexToRgba = (hex: string, alpha: number): string => {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16) || 255;
        const g = parseInt(clean.slice(2, 4), 16) || 59;
        const b = parseInt(clean.slice(4, 6), 16) || 92;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      };

      const fill = hexToRgba(cfg.color, cfg.opacity / 100);
      const border = hexToRgba(cfg.color, Math.min(0.65, (cfg.opacity / 100) * 2.4));

      if (cfg.baseline > 0) {
        root.style.backgroundImage = `linear-gradient(to bottom, ${border} 1px, transparent 1px)`;
        root.style.backgroundSize = `100% ${cfg.baseline}px`;
      }

      const container = document.createElement('div');
      Object.assign(container.style, {
        width: '100%',
        maxWidth: cfg.maxWidth > 0 ? `${cfg.maxWidth}px` : '100%',
        height: '100%',
        paddingLeft: `${cfg.margin}px`,
        paddingRight: `${cfg.margin}px`,
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: `repeat(${cfg.columns}, minmax(0, 1fr))`,
        columnGap: `${cfg.gutter}px`,
      });

      for (let i = 0; i < cfg.columns; i++) {
        const col = document.createElement('div');
        Object.assign(col.style, {
          height: '100%',
          backgroundColor: fill,
          borderLeft: `1px solid ${border}`,
          borderRight: `1px solid ${border}`,
          boxSizing: 'border-box',
        });
        container.appendChild(col);
      }

      root.appendChild(container);
      document.documentElement.appendChild(root);
      return true;
    },
  });
  return Boolean(applied);
}

export async function removeGridOverlay(tabId: number): Promise<void> {
  await executeInTab({
    tabId,
    func: () => {
      document.getElementById('lex-grid-overlay-root')?.remove();
    },
  });
}

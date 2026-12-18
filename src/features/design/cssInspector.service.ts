import { executeInTab } from '@/shared/chrome/tabs';

export interface InspectedElementSnapshot {
  selector: string;
  width: number;
  height: number;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  color: string;
  backgroundColor: string;
  padding: string;
  margin: string;
  borderRadius: string;
  cssSnippet: string;
  capturedAt: string;
}

export async function getCssInspectorStatus(tabId: number): Promise<boolean> {
  const active = await executeInTab<boolean>({
    tabId,
    func: () => Boolean((window as unknown as Record<string, unknown>).__LEX_CSS_INSPECTOR_ACTIVE__),
  });
  return Boolean(active);
}

export async function stopCssInspector(tabId: number): Promise<void> {
  await executeInTab({
    tabId,
    func: () => {
      const cleanup = (window as unknown as Record<string, unknown>).__LEX_CSS_INSPECTOR_CLEANUP__;
      if (typeof cleanup === 'function') {
        (cleanup as () => void)();
      }
    },
  });
}

export async function startCssInspector(tabId: number): Promise<boolean> {
  const started = await executeInTab<boolean>({
    tabId,
    func: () => {
      const win = window as unknown as Record<string, unknown>;
      if (typeof win.__LEX_CSS_INSPECTOR_CLEANUP__ === 'function') {
        (win.__LEX_CSS_INSPECTOR_CLEANUP__ as () => void)();
      }

      const overlay = document.createElement('div');
      overlay.id = 'lex-css-inspector-box';
      Object.assign(overlay.style, {
        position: 'fixed',
        pointerEvents: 'none',
        zIndex: '2147483646',
        border: '1px solid #525BFF',
        backgroundColor: 'rgba(82, 91, 255, 0.14)',
        boxSizing: 'border-box',
        display: 'none',
      });

      const hud = document.createElement('div');
      hud.id = 'lex-css-inspector-hud';
      Object.assign(hud.style, {
        position: 'fixed',
        pointerEvents: 'none',
        zIndex: '2147483647',
        backgroundColor: '#070911',
        color: '#F4F6FF',
        border: '1px solid rgba(255,255,255,0.22)',
        padding: '8px 10px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '11px',
        lineHeight: '1.5',
        maxWidth: '300px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        display: 'none',
      });

      document.documentElement.appendChild(overlay);
      document.documentElement.appendChild(hud);

      let currentEl: Element | null = null;

      const buildSelector = (el: Element): string => {
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : '';
        const cls =
          typeof el.className === 'string' && el.className.trim()
            ? '.' +
              el.className
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .join('.')
            : '';
        return `${tag}${id}${cls}`;
      };

      const buildSnippet = (el: Element) => {
        const s = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);
        const fontFamily = s.fontFamily.split(',')[0]?.replace(/^["']|["']$/g, '').trim() || 'inherit';

        const lines = [
          `/* ${buildSelector(el)} (${width}x${height}px) */`,
          `font-family: "${fontFamily}", sans-serif;`,
          `font-size: ${s.fontSize};`,
          `font-weight: ${s.fontWeight};`,
          `color: ${s.color};`,
        ];
        if (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)') {
          lines.push(`background-color: ${s.backgroundColor};`);
        }
        if (s.padding && s.padding !== '0px') {
          lines.push(`padding: ${s.padding};`);
        }
        if (s.margin && s.margin !== '0px') {
          lines.push(`margin: ${s.margin};`);
        }
        if (s.borderRadius && s.borderRadius !== '0px') {
          lines.push(`border-radius: ${s.borderRadius};`);
        }

        return {
          selector: buildSelector(el),
          width,
          height,
          fontFamily,
          fontSize: s.fontSize,
          fontWeight: s.fontWeight,
          color: s.color,
          backgroundColor: s.backgroundColor,
          padding: s.padding,
          margin: s.margin,
          borderRadius: s.borderRadius,
          cssSnippet: lines.join('\n'),
          capturedAt: new Date().toISOString(),
        };
      };

      const onMove = (e: MouseEvent) => {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (!target || target === overlay || target === hud) return;
        currentEl = target;

        const rect = target.getBoundingClientRect();
        overlay.style.display = 'block';
        overlay.style.left = `${rect.left}px`;
        overlay.style.top = `${rect.top}px`;
        overlay.style.width = `${rect.width}px`;
        overlay.style.height = `${rect.height}px`;

        const info = buildSnippet(target);
        hud.style.display = 'block';
        hud.textContent = '';

        const header = document.createElement('div');
        header.style.color = '#8B95FF';
        header.style.fontWeight = '700';
        header.textContent = `${info.selector} · ${info.width}×${info.height}px`;

        const line1 = document.createElement('div');
        line1.textContent = `${info.fontFamily} ${info.fontSize} (${info.fontWeight})`;

        const line2 = document.createElement('div');
        line2.style.color = '#9CA3AF';
        line2.textContent = `pad: ${info.padding} | cor: ${info.color}`;

        const hint = document.createElement('div');
        hint.style.color = '#6B7280';
        hint.style.marginTop = '4px';
        hint.textContent = 'Clique para copiar CSS · ESC para sair';

        hud.append(header, line1, line2, hint);

        const hudRect = hud.getBoundingClientRect();
        const left = Math.min(window.innerWidth - hudRect.width - 12, e.clientX + 14);
        const top = Math.min(window.innerHeight - hudRect.height - 12, e.clientY + 14);
        hud.style.left = `${Math.max(8, left)}px`;
        hud.style.top = `${Math.max(8, top)}px`;
      };

      const cleanup = () => {
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('click', onClick, true);
        window.removeEventListener('keydown', onKeyDown, true);
        overlay.remove();
        hud.remove();
        win.__LEX_CSS_INSPECTOR_ACTIVE__ = false;
        delete win.__LEX_CSS_INSPECTOR_CLEANUP__;
      };

      const onClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (!currentEl) return;

        const snapshot = buildSnippet(currentEl);
        void navigator.clipboard.writeText(snapshot.cssSnippet).catch(() => undefined);
        try {
          void chrome.storage.local.set({ lastInspectedCss: snapshot });
        } catch {
          // Ignore if storage unavailable in content context
        }

        hud.style.borderColor = '#10B981';
        hud.textContent = `CSS copiado: ${snapshot.selector}`;
        setTimeout(() => {
          cleanup();
        }, 700);
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup();
        }
      };

      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('click', onClick, true);
      window.addEventListener('keydown', onKeyDown, true);
      win.__LEX_CSS_INSPECTOR_ACTIVE__ = true;
      win.__LEX_CSS_INSPECTOR_CLEANUP__ = cleanup;
      return true;
    },
  });

  return Boolean(started);
}

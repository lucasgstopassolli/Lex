import type { PluginCatalogItem, WordPressDetectionResult } from '@/types/models';
import { executeInTab, getActiveTab, getActiveTabUrl, waitForTabComplete } from '@/shared/chrome/tabs';
import { extractWordPressBaseUrlFromSignals, getWordPressBaseUrl } from '@/shared/url';

const PULSE_CSS = `
@keyframes lexPulseAnimation {
  0% { box-shadow: 0 0 0 0 rgba(66, 74, 255, 0.75); }
  70% { box-shadow: 0 0 0 0.85rem rgba(66, 74, 255, 0); }
  100% { box-shadow: 0 0 0 0 rgba(66, 74, 255, 0); }
}
.pulse-animation {
  box-shadow: 0 0 0 0 rgba(66, 74, 255, 1);
  animation: lexPulseAnimation 2s infinite;
  border-radius: 0px;
}
`;

export const WORDPRESS_LATEST_ZIP_URL = 'https://wordpress.org/latest.zip';

export async function detectWordPressInTab(
  tabId: number,
): Promise<WordPressDetectionResult | null> {
  const domResult = await executeInTab<{
    meta: boolean;
    api: boolean;
    dir: boolean;
    currentUrl: string;
    apiHref: string | null;
    editUriHref: string | null;
    assetUrls: string[];
  }>({
    tabId,
    func: () => {
      const meta = Boolean(
        document.querySelector('meta[name="generator"][content*="WordPress"]'),
      );
      const apiEl = document.querySelector<HTMLLinkElement>('link[rel="https://api.w.org/"]');
      const editUriEl = document.querySelector<HTMLLinkElement>('link[rel="EditURI"]');
      const assetEls = Array.from(
        document.querySelectorAll<HTMLElement>(
          'link[href*="/wp-content/"], link[href*="/wp-includes/"], script[src*="/wp-content/"], script[src*="/wp-includes/"]',
        ),
      );
      const assetUrls = assetEls
        .slice(0, 20)
        .map((el) => el.getAttribute('href') || el.getAttribute('src') || '')
        .filter(Boolean);

      return {
        meta,
        api: Boolean(apiEl),
        dir: assetUrls.length > 0,
        currentUrl: window.location.href,
        apiHref: apiEl?.getAttribute('href') ?? null,
        editUriHref: editUriEl?.getAttribute('href') ?? null,
        assetUrls,
      };
    },
  });

  if (!domResult) return null;

  const isWp = domResult.meta || domResult.api || domResult.dir;
  const wpBaseUrl = isWp
    ? extractWordPressBaseUrlFromSignals({
        currentUrl: domResult.currentUrl,
        apiHref: domResult.apiHref,
        editUriHref: domResult.editUriHref,
        assetUrls: domResult.assetUrls,
      })
    : null;

  return {
    meta: domResult.meta,
    api: domResult.api,
    dir: domResult.dir,
    wpBaseUrl,
  };
}

export async function resolveActiveWordPressBaseUrl(): Promise<string> {
  const tab = await getActiveTab();
  const tabUrl = await getActiveTabUrl();
  if (!tab?.id || !tabUrl) return '';

  try {
    const detection = await detectWordPressInTab(tab.id);
    if (detection?.wpBaseUrl) return detection.wpBaseUrl;
  } catch {
    // Fallback to URL-based detection
  }

  return getWordPressBaseUrl(tabUrl);
}

export function buildPluginSearchPath(plugin: PluginCatalogItem): string {
  const term = plugin.searchName ?? plugin.name;
  return `wp-admin/plugin-install.php?s=${encodeURIComponent(term)}&tab=search&type=term`;
}

export type PluginActionOutcome =
  | { ok: true }
  | { ok: false; errorKey: 'domainNotAvailable' | 'noActiveTab' | 'downloadLinkNotFound' | 'invalidUrl' | 'unexpectedError' };

export async function viewPluginInWpAdmin(
  plugin: PluginCatalogItem,
  knownWpBase?: string | null,
  knownTabId?: number | null,
): Promise<PluginActionOutcome> {
  try {
    const wpBase = knownWpBase || (await resolveActiveWordPressBaseUrl());
    if (!wpBase) return { ok: false, errorKey: 'domainNotAvailable' };

    const tabId = knownTabId ?? (await getActiveTab())?.id;
    if (!tabId) return { ok: false, errorKey: 'noActiveTab' };

    const pluginViewUrl = new URL(buildPluginSearchPath(plugin), wpBase).href;

    await chrome.tabs.update(tabId, { url: pluginViewUrl });
    await waitForTabComplete(tabId);

    await chrome.scripting.insertCSS({
      target: { tabId },
      css: PULSE_CSS,
    });

    await executeInTab({
      tabId,
      args: [plugin.wordpressSelector],
      func: (selector: string) => {
        const highlight = () => {
          const card = document.querySelector(selector);
          if (card) {
            card.classList.add('pulse-animation');
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return true;
          }
          return false;
        };

        if (highlight()) return;

        const observer = new MutationObserver((_, obs) => {
          if (highlight()) {
            obs.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 10000);
      },
    });

    return { ok: true };
  } catch {
    return { ok: false, errorKey: 'unexpectedError' };
  }
}

export async function installPluginInWpAdmin(
  plugin: PluginCatalogItem,
  knownWpBase?: string | null,
  knownTabId?: number | null,
): Promise<PluginActionOutcome> {
  try {
    const wpBase = knownWpBase || (await resolveActiveWordPressBaseUrl());
    if (!wpBase) return { ok: false, errorKey: 'domainNotAvailable' };

    const tabId = knownTabId ?? (await getActiveTab())?.id;
    if (!tabId) return { ok: false, errorKey: 'noActiveTab' };

    const pluginViewUrl = new URL(buildPluginSearchPath(plugin), wpBase).href;
    const installLinkSelector = `#the-list > div.plugin-card${plugin.wordpressSelector} > div.plugin-card-top > div.action-links > ul > li:nth-child(1) > a`;

    await chrome.tabs.update(tabId, { url: pluginViewUrl });
    await waitForTabComplete(tabId);

    const lookup = await executeInTab<{ href?: string; error?: string }, [string]>({
      tabId,
      args: [installLinkSelector],
      func: (selector: string) => {
        const el = document.querySelector(selector);
        const href = el?.getAttribute('href');
        return href ? { href } : { error: `Element not found: ${selector}` };
      },
    });

    if (!lookup || lookup.error) {
      return { ok: false, errorKey: 'downloadLinkNotFound' };
    }

    if (!lookup.href || !lookup.href.startsWith('http')) {
      return { ok: false, errorKey: 'invalidUrl' };
    }

    await chrome.tabs.update(tabId, { url: lookup.href });
    await waitForTabComplete(tabId);

    return { ok: true };
  } catch {
    return { ok: false, errorKey: 'unexpectedError' };
  }
}

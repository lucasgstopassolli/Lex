import type { PluginCatalogItem, WordPressDetectionResult } from '@/types/models';
import { executeInTab, getActiveTab, getActiveTabUrl, waitForTabComplete } from '@/shared/chrome/tabs';
import { getWordPressBaseUrl } from '@/shared/url';

const PULSE_CSS = `
@keyframes lexPulseAnimation {
  0% { box-shadow: 0 0 0 0 rgba(66, 74, 255, 0.75); }
  70% { box-shadow: 0 0 0 0.85rem rgba(66, 74, 255, 0); }
  100% { box-shadow: 0 0 0 0 rgba(66, 74, 255, 0); }
}
.pulse-animation {
  box-shadow: 0 0 0 0 rgba(66, 74, 255, 1);
  animation: lexPulseAnimation 2s infinite;
  border-radius: 6px;
}
`;

export const WORDPRESS_LATEST_ZIP_URL = 'https://wordpress.org/latest.zip';

export async function detectWordPressInTab(
  tabId: number,
): Promise<WordPressDetectionResult | null> {
  return executeInTab<WordPressDetectionResult>({
    tabId,
    func: () => {
      const meta = Boolean(
        document.querySelector('meta[name="generator"][content*="WordPress"]'),
      );
      const api = Boolean(document.querySelector('link[rel="https://api.w.org/"]'));
      const dir = Boolean(
        document.querySelector(
          'link[href*="/wp-content/"], link[href*="/wp-includes/"], script[src*="/wp-content/"], script[src*="/wp-includes/"]',
        ),
      );
      return { meta, api, dir };
    },
  });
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
): Promise<PluginActionOutcome> {
  try {
    const tabUrl = await getActiveTabUrl();
    const wpBase = getWordPressBaseUrl(tabUrl);
    if (!wpBase) return { ok: false, errorKey: 'domainNotAvailable' };

    const tab = await getActiveTab();
    if (!tab?.id) return { ok: false, errorKey: 'noActiveTab' };

    const pluginViewUrl = new URL(buildPluginSearchPath(plugin), wpBase).href;

    await chrome.tabs.update(tab.id, { url: pluginViewUrl });
    await waitForTabComplete(tab.id);

    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      css: PULSE_CSS,
    });

    await executeInTab({
      tabId: tab.id,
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
): Promise<PluginActionOutcome> {
  try {
    const tabUrl = await getActiveTabUrl();
    const wpBase = getWordPressBaseUrl(tabUrl);
    if (!wpBase) return { ok: false, errorKey: 'domainNotAvailable' };

    const tab = await getActiveTab();
    if (!tab?.id) return { ok: false, errorKey: 'noActiveTab' };

    const pluginViewUrl = new URL(buildPluginSearchPath(plugin), wpBase).href;
    const installLinkSelector = `#the-list > div.plugin-card${plugin.wordpressSelector} > div.plugin-card-top > div.action-links > ul > li:nth-child(1) > a`;

    await chrome.tabs.update(tab.id, { url: pluginViewUrl });
    await waitForTabComplete(tab.id);

    const lookup = await executeInTab<{ href?: string; error?: string }, [string]>({
      tabId: tab.id,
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

    await chrome.tabs.update(tab.id, { url: lookup.href });
    await waitForTabComplete(tab.id);

    return { ok: true };
  } catch {
    return { ok: false, errorKey: 'unexpectedError' };
  }
}

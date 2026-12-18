import { executeInTab } from '@/shared/chrome/tabs';
import { ensureSlash } from '@/shared/url';

export interface InstalledPlugin {
  pluginFile: string;
  slug: string;
  name: string;
  version: string;
  description: string;
  active: boolean;
  hasUpdate: boolean;
  newVersion: string | null;
  activateUrl: string | null;
  deactivateUrl: string | null;
  deleteUrl: string | null;
  updateUrl: string | null;
}

export type InstalledPluginsFetchResult =
  | { status: 'ok'; plugins: InstalledPlugin[]; rawHtml?: string }
  | { status: 'unauthenticated'; plugins: [] }
  | { status: 'error'; plugins: []; message: string };

function resolveAdminUrl(href: string | null, wpBase: string): string | null {
  if (!href) return null;
  try {
    return new URL(href, `${ensureSlash(wpBase)}wp-admin/`).href;
  } catch {
    return null;
  }
}

function extractVersion(metaText: string): string {
  const match = /(?:Vers[aã]o|Version)\s+([^\s|]+)/i.exec(metaText);
  return match?.[1]?.trim() ?? '—';
}

function extractNewVersion(updateText: string): string | null {
  const match = /(?:vers[aã]o|version)\s+([0-9][0-9a-zA-Z._-]*)/i.exec(updateText);
  return match?.[1]?.replace(/\.+$/, '').trim() ?? null;
}

export function parsePluginsAdminHtml(
  html: string,
  wpBase: string,
): InstalledPluginsFetchResult {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  // Detect WordPress login redirect page
  if (doc.querySelector('#loginform') || doc.querySelector('form[name="loginform"]')) {
    return { status: 'unauthenticated', plugins: [] };
  }

  const tbody = doc.querySelector('tbody#the-list');
  if (!tbody) {
    return { status: 'unauthenticated', plugins: [] };
  }

  const rows = Array.from(tbody.querySelectorAll<HTMLTableRowElement>('tr[data-plugin]'));
  const plugins: InstalledPlugin[] = rows.map((row) => {
    const pluginFile = row.getAttribute('data-plugin') ?? '';
    const slug = row.getAttribute('data-slug') ?? pluginFile.split('/')[0] ?? pluginFile;
    const name =
      row.querySelector('.plugin-title strong')?.textContent?.trim() ||
      row.querySelector('.plugin-title')?.textContent?.trim() ||
      slug;

    const description =
      row.querySelector('.plugin-description p')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

    const metaText =
      row.querySelector('.plugin-version-author-uri')?.textContent?.replace(/\s+/g, ' ').trim() ??
      '';
    const version = extractVersion(metaText);

    const active = row.classList.contains('active');
    const hasUpdate = row.classList.contains('update');

    const activateHref =
      row.querySelector<HTMLAnchorElement>('.row-actions .activate a')?.getAttribute('href') ??
      null;
    const deactivateHref =
      row.querySelector<HTMLAnchorElement>('.row-actions .deactivate a')?.getAttribute('href') ??
      null;
    const deleteHref =
      row.querySelector<HTMLAnchorElement>('.row-actions .delete a')?.getAttribute('href') ?? null;

    let updateHref: string | null = null;
    let newVersion: string | null = null;

    const nextRow = row.nextElementSibling;
    if (nextRow && nextRow.classList.contains('plugin-update-tr')) {
      updateHref =
        nextRow
          .querySelector<HTMLAnchorElement>('a.update-link, a[href*="action=upgrade-plugin"]')
          ?.getAttribute('href') ?? null;
      newVersion = extractNewVersion(nextRow.textContent ?? '');
    }

    return {
      pluginFile,
      slug,
      name,
      version,
      description,
      active,
      hasUpdate: hasUpdate || Boolean(updateHref),
      newVersion,
      activateUrl: resolveAdminUrl(activateHref, wpBase),
      deactivateUrl: resolveAdminUrl(deactivateHref, wpBase),
      deleteUrl: resolveAdminUrl(deleteHref, wpBase),
      updateUrl: resolveAdminUrl(updateHref, wpBase),
    };
  });

  return { status: 'ok', plugins, rawHtml: html };
}

export async function fetchInstalledPlugins(
  wpBase: string,
): Promise<InstalledPluginsFetchResult> {
  if (!wpBase) {
    return { status: 'error', plugins: [], message: 'URL WordPress indisponível.' };
  }

  try {
    const url = `${ensureSlash(wpBase)}wp-admin/plugins.php`;
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
    });

    if (response.status === 401 || response.status === 403) {
      return { status: 'unauthenticated', plugins: [] };
    }

    if (response.url && response.url.includes('wp-login.php')) {
      return { status: 'unauthenticated', plugins: [] };
    }

    if (!response.ok) {
      return {
        status: 'error',
        plugins: [],
        message: `Erro HTTP ${response.status} ao consultar plugins.`,
      };
    }

    const html = await response.text();
    return parsePluginsAdminHtml(html, wpBase);
  } catch {
    return {
      status: 'error',
      plugins: [],
      message: 'Não foi possível consultar wp-admin/plugins.php.',
    };
  }
}

export async function toggleInstalledPlugin(plugin: InstalledPlugin): Promise<boolean> {
  const targetUrl = plugin.active ? plugin.deactivateUrl : plugin.activateUrl;
  if (!targetUrl) return false;

  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      credentials: 'include',
    });
    return res.ok && !res.url.includes('wp-login.php');
  } catch {
    return false;
  }
}

export async function deleteInstalledPlugin(plugin: InstalledPlugin): Promise<boolean> {
  if (plugin.active || !plugin.deleteUrl) return false;

  try {
    // 1. Fetch WordPress confirmation form to obtain its CSRF nonce
    const confirmRes = await fetch(plugin.deleteUrl, {
      method: 'GET',
      credentials: 'include',
    });
    if (!confirmRes.ok || confirmRes.url.includes('wp-login.php')) return false;

    const confirmHtml = await confirmRes.text();
    const doc = new DOMParser().parseFromString(confirmHtml, 'text/html');
    const form = doc.querySelector<HTMLFormElement>('form[method="post"]');
    if (!form) return false;

    const formData = new URLSearchParams();
    form.querySelectorAll<HTMLInputElement>('input[name]').forEach((input) => {
      if (input.type === 'submit' && input.name !== 'submit') return;
      formData.append(input.name, input.value);
    });
    if (!formData.has('verify-delete')) {
      formData.set('verify-delete', '1');
    }
    if (!formData.has('submit')) {
      formData.set('submit', 'Yes, delete these files');
    }

    const actionAttr = form.getAttribute('action') || plugin.deleteUrl;
    const postUrl = new URL(actionAttr, plugin.deleteUrl).href;

    const deleteRes = await fetch(postUrl, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    return deleteRes.ok && !deleteRes.url.includes('wp-login.php');
  } catch {
    return false;
  }
}

/**
 * Passive fallback when user is not logged into wp-admin:
 * discovers plugin slugs referenced in public /wp-content/plugins/<slug>/ assets.
 */
export async function detectPublicPluginSlugs(tabId: number): Promise<string[]> {
  const result = await executeInTab<string[]>({
    tabId,
    func: () => {
      const slugs = new Set<string>();
      const regex = /\/wp-content\/plugins\/([^/?#]+)\//i;
      document.querySelectorAll('link[href], script[src]').forEach((el) => {
        const raw = el.getAttribute('href') || el.getAttribute('src') || '';
        const match = regex.exec(raw);
        if (match?.[1]) slugs.add(match[1]);
      });
      return Array.from(slugs).sort();
    },
  });

  return result ?? [];
}

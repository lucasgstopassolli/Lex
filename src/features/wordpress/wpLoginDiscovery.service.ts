import { executeInTab } from '@/shared/chrome/tabs';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { ensureSlash, parseHttpUrl } from '@/shared/url';

export type LoginDiscoverySource =
  | 'saved'
  | 'default'
  | 'redirect'
  | 'home-html'
  | 'page-html'
  | 'robots'
  | 'not-found';

export interface LoginDiscoveryResult {
  url: string | null;
  source: LoginDiscoverySource;
}

function normalizeSiteKey(wpBase: string): string {
  return ensureSlash(wpBase).toLowerCase();
}

export async function getSavedCustomLoginUrl(wpBase: string): Promise<string | null> {
  const map = await getStorageValue('customWpLoginUrls');
  return map[normalizeSiteKey(wpBase)] ?? null;
}

export async function saveCustomLoginUrl(wpBase: string, rawInput: string): Promise<string | null> {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let resolved: string;
  try {
    resolved = new URL(trimmed, ensureSlash(wpBase)).href;
  } catch {
    return null;
  }

  const parsed = parseHttpUrl(resolved);
  if (!parsed) return null;

  const map = await getStorageValue('customWpLoginUrls');
  await setStorageValue('customWpLoginUrls', {
    ...map,
    [normalizeSiteKey(wpBase)]: parsed.href,
  });

  return parsed.href;
}

export async function clearCustomLoginUrl(wpBase: string): Promise<void> {
  const map = await getStorageValue('customWpLoginUrls');
  const key = normalizeSiteKey(wpBase);
  if (key in map) {
    const next = { ...map };
    delete next[key];
    await setStorageValue('customWpLoginUrls', next);
  }
}

function cleanLoginUrl(rawHref: string, baseUrl: string, origin: string): string | null {
  try {
    const parsed = new URL(rawHref, baseUrl);
    if (parsed.origin !== origin) return null;
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

    if (
      parsed.searchParams.get('action') === 'lostpassword' ||
      parsed.searchParams.get('action') === 'register'
    ) {
      parsed.searchParams.delete('action');
    }
    parsed.searchParams.delete('redirect_to');
    parsed.hash = '';
    return parsed.href;
  } catch {
    return null;
  }
}

export function extractLoginUrlFromHtml(html: string, baseUrl: string): string | null {
  const base = parseHttpUrl(baseUrl);
  if (!base) return null;

  const doc = new DOMParser().parseFromString(html, 'text/html');

  const loginForm =
    doc.querySelector<HTMLFormElement>('form#loginform') ??
    Array.from(doc.querySelectorAll<HTMLFormElement>('form')).find(
      (f) =>
        Boolean(f.querySelector('input[name="log"]')) &&
        Boolean(f.querySelector('input[name="pwd"]')),
    );

  if (loginForm) {
    const action = loginForm.getAttribute('action');
    const resolved = cleanLoginUrl(action || base.href, base.href, base.origin);
    if (resolved) return resolved;
  }

  const anchors = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href]'));
  for (const a of anchors) {
    const href = a.getAttribute('href') ?? '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    if (/[?&](?:redirect_to|action=lostpassword)=?/i.test(href)) {
      const resolved = cleanLoginUrl(href, base.href, base.origin);
      if (resolved) return resolved;
    }
  }

  const loginTextRegex =
    /^(?:entrar|login|fazer login|log in|sign in|acessar painel|painel|área restrita)$/i;
  for (const a of anchors) {
    const href = a.getAttribute('href') ?? '';
    const text = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    if (loginTextRegex.test(text)) {
      const resolved = cleanLoginUrl(href, base.href, base.origin);
      if (resolved && resolved !== ensureSlash(base.href)) {
        return resolved;
      }
    }
  }

  return null;
}

export function extractLoginUrlFromRobotsTxt(robotsTxt: string, wpBase: string): string | null {
  const base = parseHttpUrl(wpBase);
  if (!base) return null;

  const customLoginHint =
    /(?:login|acesso|painel|entrar|restrito|cms|portal|signin|auth|backend|gerenciar|admin)/i;
  const standardIgnored = /^\/?(?:wp-admin|wp-login\.php|wp-includes|wp-content|xmlrpc\.php)/i;

  const lines = robotsTxt.split(/\r?\n/);
  for (const line of lines) {
    const match = /^\s*Disallow\s*:\s*(\S+)/i.exec(line);
    const rawPath = match?.[1]?.trim();
    if (!rawPath || rawPath === '/' || rawPath.includes('*') || rawPath.includes('?')) continue;

    const cleanPath = rawPath.replace(/^\/+/, '');
    if (standardIgnored.test(cleanPath)) continue;

    if (customLoginHint.test(cleanPath)) {
      try {
        return new URL(rawPath, base.origin).href;
      } catch {
        continue;
      }
    }
  }

  return null;
}

function looksLikeWpLoginOrAdmin(html: string): boolean {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Boolean(
    doc.querySelector('#loginform') ||
      (doc.querySelector('input[name="log"]') && doc.querySelector('input[name="pwd"]')) ||
      doc.querySelector('#wpadminbar') ||
      doc.querySelector('body.wp-admin'),
  );
}

export async function discoverWpAdminOrLoginUrl(
  wpBase: string,
  tabId: number | null,
  preferredAdminSubpath = 'plugins.php',
): Promise<LoginDiscoveryResult> {
  const base = parseHttpUrl(wpBase);
  if (!base) return { url: null, source: 'not-found' };

  const saved = await getSavedCustomLoginUrl(wpBase);
  if (saved) {
    return { url: saved, source: 'saved' };
  }

  const defaultAdminUrl = `${ensureSlash(wpBase)}wp-admin/${preferredAdminSubpath}`;
  try {
    const res = await fetch(defaultAdminUrl, {
      method: 'GET',
      credentials: 'include',
      redirect: 'follow',
    });
    if (res.ok) {
      const html = await res.text();
      if (looksLikeWpLoginOrAdmin(html)) {
        const finalUrl = res.url || defaultAdminUrl;
        const redirectedToCustom =
          !finalUrl.includes('/wp-admin') && !finalUrl.includes('/wp-login.php');
        if (redirectedToCustom) {
          await saveCustomLoginUrl(wpBase, finalUrl);
          return { url: finalUrl, source: 'redirect' };
        }
        return { url: finalUrl, source: 'default' };
      }
    }
  } catch {
    // Continue to HTML/robots inspection
  }

  try {
    const homeRes = await fetch(ensureSlash(wpBase), {
      method: 'GET',
      credentials: 'omit',
      redirect: 'follow',
    });
    if (homeRes.ok) {
      const foundInHome = extractLoginUrlFromHtml(await homeRes.text(), homeRes.url || wpBase);
      if (foundInHome) {
        await saveCustomLoginUrl(wpBase, foundInHome);
        return { url: foundInHome, source: 'home-html' };
      }
    }
  } catch {
    // Continue
  }

  if (tabId !== null) {
    try {
      const pageSnapshot = await executeInTab<{ html: string; url: string }>({
        tabId,
        func: () => ({
          html: document.documentElement?.outerHTML ?? '',
          url: window.location.href,
        }),
      });
      if (pageSnapshot?.html) {
        const foundInPage = extractLoginUrlFromHtml(pageSnapshot.html, pageSnapshot.url);
        if (foundInPage) {
          await saveCustomLoginUrl(wpBase, foundInPage);
          return { url: foundInPage, source: 'page-html' };
        }
      }
    } catch {
      // Continue
    }
  }

  try {
    const robotsRes = await fetch(`${base.origin}/robots.txt`, {
      method: 'GET',
      credentials: 'omit',
    });
    if (robotsRes.ok) {
      const foundInRobots = extractLoginUrlFromRobotsTxt(await robotsRes.text(), wpBase);
      if (foundInRobots) {
        return { url: foundInRobots, source: 'robots' };
      }
    }
  } catch {
    // Not found
  }

  return { url: null, source: 'not-found' };
}

export function ensureSlash(url: string): string {
  if (!url) return '';
  return url.endsWith('/') ? url : `${url}/`;
}

export function isHttpUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseHttpUrl(rawUrl: string | undefined | null): URL | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Extracts the base URL of a WordPress installation from a URL alone.
 * If the current URL is within /wp-admin/, it returns everything up to that point.
 * Otherwise, it returns the origin with trailing slash.
 */
export function getWordPressBaseUrl(url: URL | null): string {
  if (!url) return '';
  const wpAdminIndex = url.pathname.indexOf('/wp-admin/');
  if (wpAdminIndex !== -1) {
    return `${url.origin}${url.pathname.substring(0, wpAdminIndex + 1)}`;
  }
  return `${url.origin}/`;
}

export interface WordPressUrlSignals {
  currentUrl: string;
  apiHref?: string | null;
  editUriHref?: string | null;
  assetUrls?: string[];
}

function cutBeforeMarker(rawHref: string, origin: string, marker: string): string | null {
  try {
    const parsed = new URL(rawHref, origin);
    if (parsed.origin !== origin) return null;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    return ensureSlash(`${parsed.origin}${parsed.pathname.substring(0, idx + 1)}`);
  } catch {
    return null;
  }
}

/**
 * Resolves the real WordPress base URL, including subdirectory installations
 * (e.g. https://example.com/blog/ or https://example.com/pt/blog/),
 * using DOM signals before making any wp-admin or REST API requests.
 */
export function extractWordPressBaseUrlFromSignals(signals: WordPressUrlSignals): string {
  const current = parseHttpUrl(signals.currentUrl);
  if (!current) return '';

  // 1. If already inside /wp-admin/ (or /wp-login.php)
  const fromAdmin =
    cutBeforeMarker(current.href, current.origin, '/wp-admin/') ??
    cutBeforeMarker(current.href, current.origin, '/wp-login.php');
  if (fromAdmin) return fromAdmin;

  // 2. Official WordPress REST API discovery link: <link rel="https://api.w.org/" href="...">
  if (signals.apiHref) {
    try {
      const apiUrl = new URL(signals.apiHref, current.href);
      if (apiUrl.origin === current.origin) {
        const wpJsonIdx = apiUrl.pathname.indexOf('/wp-json');
        if (wpJsonIdx !== -1) {
          return ensureSlash(`${apiUrl.origin}${apiUrl.pathname.substring(0, wpJsonIdx + 1)}`);
        }
        if (apiUrl.searchParams.has('rest_route')) {
          return ensureSlash(`${apiUrl.origin}${apiUrl.pathname}`);
        }
      }
    } catch {
      // ignore invalid URL
    }
  }

  // 3. EditURI / xmlrpc.php discovery link
  if (signals.editUriHref) {
    const fromXmlRpc = cutBeforeMarker(signals.editUriHref, current.origin, '/xmlrpc.php');
    if (fromXmlRpc) return fromXmlRpc;
  }

  // 4. First-party assets in /wp-content/ or /wp-includes/ (ignoring external CDNs)
  if (signals.assetUrls && signals.assetUrls.length > 0) {
    for (const rawAsset of signals.assetUrls) {
      const fromContent =
        cutBeforeMarker(rawAsset, current.origin, '/wp-content/') ??
        cutBeforeMarker(rawAsset, current.origin, '/wp-includes/');
      if (fromContent) return fromContent;
    }
  }

  // 5. Fallback to origin root
  return `${current.origin}/`;
}

/**
 * Computes the path relative to the WordPress installation base
 * (e.g. page "/blog/old-post/" with base "https://site.com/blog/" -> "/old-post/").
 */
export function getPathRelativeToWpBase(pageUrl: URL, wpBase: string): string {
  const base = parseHttpUrl(wpBase);
  if (!base) return pageUrl.pathname;
  const basePath = base.pathname.endsWith('/') ? base.pathname.slice(0, -1) : base.pathname;
  if (basePath && pageUrl.pathname.startsWith(basePath)) {
    const rel = pageUrl.pathname.slice(basePath.length);
    return rel.startsWith('/') ? rel : `/${rel}`;
  }
  return pageUrl.pathname;
}

export function getOriginPattern(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/*`;
}

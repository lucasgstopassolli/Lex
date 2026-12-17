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
 * Extracts the base URL of a WordPress installation.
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

export function getOriginPattern(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/*`;
}

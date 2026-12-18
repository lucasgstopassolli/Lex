import { executeInTab } from '@/shared/chrome/tabs';
import { ensureSlash } from '@/shared/url';
import type { InstalledPlugin } from './installedPlugins.service';

export type HealthSeverity = 'critical' | 'warning' | 'ok' | 'info';
export type OverallCriticality = 'healthy' | 'warning' | 'critical';

export interface HealthFinding {
  id: string;
  severity: HealthSeverity;
  title: string;
  detail: string;
}

export interface WordPressVersionInfo {
  current: string | null;
  latest: string | null;
  updateAvailable: boolean;
  exposedInMeta: boolean;
}

export interface SiteHealthInput {
  isHttps: boolean;
  wpVersion: WordPressVersionInfo;
  plugins: InstalledPlugin[];
  authenticated: boolean;
}

export interface SiteHealthReport {
  score: number;
  level: OverallCriticality;
  label: string;
  findings: HealthFinding[];
  stats: {
    totalPlugins: number;
    activePlugins: number;
    inactivePlugins: number;
    outdatedPlugins: number;
  };
}

const SECURITY_SLUGS = [
  'wordfence',
  'better-wp-security',
  'ithemes-security',
  'sucuri-scanner',
  'all-in-one-wp-security-and-firewall',
  'wp-cerber',
  'malcare-security',
  'patchstack',
  'defender-security',
];

const CACHE_SLUGS = [
  'litespeed-cache',
  'wp-rocket',
  'w3-total-cache',
  'wp-super-cache',
  'wp-fastest-cache',
  'flying-press',
  'autoptimize',
  'sg-cachepress',
  'breeze',
];

const SEO_SLUGS = [
  'seo-by-rank-math',
  'wp-seopress',
  'wordpress-seo',
  'all-in-one-seo-pack',
  'autodescription',
];

function hasActiveCategory(plugins: InstalledPlugin[], slugs: string[]): InstalledPlugin | null {
  return (
    plugins.find(
      (p) =>
        p.active &&
        slugs.some(
          (slug) => p.slug.toLowerCase().includes(slug) || p.pluginFile.toLowerCase().includes(slug),
        ),
    ) ?? null
  );
}

export function evaluateSiteHealth(input: SiteHealthInput): SiteHealthReport {
  const findings: HealthFinding[] = [];
  let score = 100;

  const totalPlugins = input.plugins.length;
  const activePlugins = input.plugins.filter((p) => p.active).length;
  const inactivePlugins = totalPlugins - activePlugins;
  const outdatedPlugins = input.plugins.filter((p) => p.hasUpdate).length;

  // 1. HTTPS check
  if (!input.isHttps) {
    score -= 30;
    findings.push({
      id: 'https',
      severity: 'critical',
      title: 'Site sem HTTPS',
      detail: 'A conexão atual não usa SSL/TLS. Credenciais e tráfego ficam expostos.',
    });
  } else {
    findings.push({
      id: 'https',
      severity: 'ok',
      title: 'HTTPS ativo',
      detail: 'Conexão criptografada via SSL/TLS.',
    });
  }

  // 2. WordPress core version
  if (input.wpVersion.updateAvailable) {
    score -= 25;
    findings.push({
      id: 'wp-core',
      severity: 'critical',
      title: 'WordPress desatualizado',
      detail: input.wpVersion.latest
        ? `Versão atual ${input.wpVersion.current ?? '?'} — atualização ${input.wpVersion.latest} disponível.`
        : 'Há uma nova versão do WordPress disponível no wp-admin.',
    });
  } else if (input.wpVersion.current) {
    findings.push({
      id: 'wp-core',
      severity: 'ok',
      title: `WordPress ${input.wpVersion.current}`,
      detail: input.authenticated
        ? 'Nenhuma atualização pendente detectada para o núcleo.'
        : 'Versão detectada publicamente.',
    });
  }

  // 3. Exposed generator meta tag
  if (input.wpVersion.exposedInMeta) {
    score -= 8;
    findings.push({
      id: 'meta-exposed',
      severity: 'warning',
      title: 'Versão exposta no HTML',
      detail: 'A meta tag generator revela a versão do WordPress publicamente.',
    });
  }

  // 4. Outdated plugins
  if (input.authenticated) {
    if (outdatedPlugins >= 3) {
      score -= 25;
      findings.push({
        id: 'plugins-outdated',
        severity: 'critical',
        title: `${outdatedPlugins} plugins desatualizados`,
        detail: 'Alto acúmulo de atualizações pendentes aumenta o risco de vulnerabilidades.',
      });
    } else if (outdatedPlugins > 0) {
      score -= outdatedPlugins * 8;
      findings.push({
        id: 'plugins-outdated',
        severity: 'warning',
        title: `${outdatedPlugins} plugin(s) com atualização disponível`,
        detail: 'Mantenha plugins atualizados para correções de segurança e compatibilidade.',
      });
    } else if (totalPlugins > 0) {
      findings.push({
        id: 'plugins-outdated',
        severity: 'ok',
        title: 'Todos os plugins atualizados',
        detail: `${totalPlugins} plugin(s) verificado(s) sem pendências.`,
      });
    }

    // 5. Inactive plugins hygiene
    if (inactivePlugins >= 3) {
      score -= 10;
      findings.push({
        id: 'plugins-inactive',
        severity: 'warning',
        title: `${inactivePlugins} plugins inativos`,
        detail: 'Remova plugins sem uso para reduzir superfície de ataque e peso no servidor.',
      });
    } else if (inactivePlugins > 0) {
      findings.push({
        id: 'plugins-inactive',
        severity: 'info',
        title: `${inactivePlugins} plugin(s) inativo(s)`,
        detail: 'Considere excluir caso não sejam mais necessários.',
      });
    }

    // 6. Active plugins count
    if (activePlugins >= 25) {
      score -= 10;
      findings.push({
        id: 'plugins-volume',
        severity: 'warning',
        title: `Volume alto de plugins ativos (${activePlugins})`,
        detail: 'Muitos plugins simultâneos podem impactar performance e conflitos.',
      });
    }

    // 7. Essential stack checks (Security, Cache, SEO)
    const securityPlugin = hasActiveCategory(input.plugins, SECURITY_SLUGS);
    if (!securityPlugin) {
      score -= 8;
      findings.push({
        id: 'stack-security',
        severity: 'warning',
        title: 'Sem plugin de segurança ativo',
        detail: 'Nenhum firewall/scanner conhecido (ex.: Wordfence, Solid Security) detectado.',
      });
    } else {
      findings.push({
        id: 'stack-security',
        severity: 'ok',
        title: `Segurança: ${securityPlugin.name}`,
        detail: 'Proteção ativa detectada no ambiente.',
      });
    }

    const cachePlugin = hasActiveCategory(input.plugins, CACHE_SLUGS);
    if (!cachePlugin) {
      findings.push({
        id: 'stack-cache',
        severity: 'info',
        title: 'Sem plugin de cache detectado',
        detail: 'Considere LiteSpeed Cache ou similar caso não use cache em nível de servidor.',
      });
    }

    const seoPlugin = hasActiveCategory(input.plugins, SEO_SLUGS);
    if (!seoPlugin) {
      findings.push({
        id: 'stack-seo',
        severity: 'info',
        title: 'Sem plugin de SEO detectado',
        detail: 'Nenhum plugin de SEO ativo (ex.: Rank Math, SEOPress, Yoast).',
      });
    }
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const hasCriticalFinding = findings.some((f) => f.severity === 'critical');

  let level: OverallCriticality = 'healthy';
  let label = 'Saudável';

  if (clampedScore < 55 || hasCriticalFinding) {
    level = 'critical';
    label = 'Crítico';
  } else if (clampedScore < 82) {
    level = 'warning';
    label = 'Atenção';
  }

  // Sort findings by severity: critical -> warning -> info -> ok
  const weight: Record<HealthSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
    ok: 3,
  };
  findings.sort((a, b) => weight[a.severity] - weight[b.severity]);

  return {
    score: clampedScore,
    level,
    label,
    findings,
    stats: {
      totalPlugins,
      activePlugins,
      inactivePlugins,
      outdatedPlugins,
    },
  };
}

const WP_CORE_ASSET_PATTERNS = [
  /load-styles\.php/i,
  /load-scripts\.php/i,
  /\/wp-admin\/css\//i,
  /\/wp-admin\/js\//i,
  /\/wp-includes\/css\/dist\/block-library\//i,
  /\/wp-includes\/css\/dashicons/i,
  /\/wp-includes\/css\/classic-themes/i,
  /\/wp-includes\/css\/admin-bar/i,
  /\/wp-includes\/js\/wp-emoji-release/i,
  /\/wp-includes\/js\/wp-embed/i,
];

const WP_VERSION_REGEX = /^([4-9]\.[0-9]+(?:\.[0-9]+)?)(?:-[a-z0-9.]+)?$/i;

export function extractWpCoreVersionFromAssets(doc: Document): string | null {
  const elements = doc.querySelectorAll('link[href], script[src]');
  for (const el of Array.from(elements)) {
    const raw = el.getAttribute('href') || el.getAttribute('src') || '';
    if (!raw) continue;
    if (!WP_CORE_ASSET_PATTERNS.some((re) => re.test(raw))) continue;

    const verMatch = /[?&]ver=([^&#]+)/i.exec(raw);
    const candidate = verMatch?.[1]?.trim();
    if (candidate && WP_VERSION_REGEX.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function parseWpVersionFromAdminHtml(html: string): {
  current: string | null;
  latest: string | null;
  updateAvailable: boolean;
} {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const footerText =
    doc.querySelector('#footer-upgrade')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  let current: string | null = null;
  let latest: string | null = null;
  let updateAvailable = false;

  // 1. Footer when update available: "Obtenha a versão 6.7.2" or "Get Version 6.7.2"
  const upgradeMatch =
    /(?:Obtenha a vers[aã]o|Baixar vers[aã]o|Get Version)\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(
      footerText,
    );
  if (upgradeMatch?.[1]) {
    latest = upgradeMatch[1];
    updateAvailable = true;
  } else {
    // Footer when up-to-date: "Versão 6.7.1" or "Version 6.7.1"
    const currentMatch = /(?:Vers[aã]o|Version)\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(footerText);
    if (currentMatch?.[1]) {
      current = currentMatch[1];
    }
  }

  // 2. Update nag banner
  if (doc.querySelector('.update-nag a[href*="update-core.php"]')) {
    updateAvailable = true;
    const nagText = doc.querySelector('.update-nag')?.textContent ?? '';
    const nagVersion = /([0-9]+\.[0-9]+(?:\.[0-9]+)?)/.exec(nagText);
    if (nagVersion?.[1]) latest = nagVersion[1];
  }

  // 3. Core admin/includes asset ?ver= (works even if footer is hidden or replaced by upgrade link)
  if (!current) {
    current = extractWpCoreVersionFromAssets(doc);
  }

  // 4. About / Update-Core page headings & badges
  if (!current) {
    const headerText =
      doc.querySelector('.about__header-title, .about__header-badge, .about__header-text, h1')
        ?.textContent ?? '';
    const headerMatch = /WordPress\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(headerText);
    if (headerMatch?.[1]) {
      current = headerMatch[1];
    }
  }

  if (!current) {
    const bodyText = doc.body?.textContent ?? '';
    const bodyCurrent =
      /(?:Vers[aã]o atual|Current version|voc[eê] est[aá] usando a vers[aã]o)\s*:?\s*([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(
        bodyText,
      );
    if (bodyCurrent?.[1]) current = bodyCurrent[1];
  }

  return { current, latest, updateAvailable };
}

export function parseWpVersionFromFeedOrReadme(text: string): string | null {
  // RSS feed: <generator>https://wordpress.org/?v=6.7.1</generator>
  const feedMatch = /wordpress\.org\/\?v=([4-9]\.[0-9]+(?:\.[0-9]+)?)/i.exec(text);
  if (feedMatch?.[1]) return feedMatch[1];

  // readme.html: Version 6.7.1 / Versão 6.7.1
  const readmeMatch = /(?:Version|Vers[aã]o)\s+([4-9]\.[0-9]+(?:\.[0-9]+)?)/i.exec(text);
  if (readmeMatch?.[1]) return readmeMatch[1];

  return null;
}

export async function fetchAdminAboutVersion(wpBase: string): Promise<string | null> {
  if (!wpBase) return null;
  try {
    const res = await fetch(`${ensureSlash(wpBase)}wp-admin/about.php`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok || res.url.includes('wp-login.php')) return null;
    const parsed = parseWpVersionFromAdminHtml(await res.text());
    return parsed.current;
  } catch {
    return null;
  }
}

export async function fetchPublicFallbackVersion(wpBase: string): Promise<string | null> {
  if (!wpBase) return null;
  const base = ensureSlash(wpBase);

  for (const path of ['feed/', 'readme.html']) {
    try {
      const res = await fetch(`${base}${path}`, {
        method: 'GET',
        credentials: 'omit',
      });
      if (!res.ok) continue;
      const version = parseWpVersionFromFeedOrReadme(await res.text());
      if (version) return version;
    } catch {
      // try next source
    }
  }

  return null;
}

export interface HomeDiagnostics {
  url: string;
  isHttps: boolean;
  meta: boolean;
  api: boolean;
  dir: boolean;
  exposedInMeta: boolean;
  version: string | null;
  publicPluginSlugs: string[];
}

export function parseHomeHtmlDiagnostics(html: string, finalUrl: string): HomeDiagnostics {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const metaEl = doc.querySelector<HTMLMetaElement>(
    'meta[name="generator"][content*="WordPress"]',
  );
  const versionMatch = metaEl?.content
    ? /WordPress\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(metaEl.content)
    : null;
  const assetVersion = extractWpCoreVersionFromAssets(doc);

  const api = Boolean(doc.querySelector('link[rel="https://api.w.org/"]'));

  const assetEls = doc.querySelectorAll(
    'link[href*="/wp-content/"], link[href*="/wp-includes/"], script[src*="/wp-content/"], script[src*="/wp-includes/"]',
  );
  const dir = assetEls.length > 0;

  const slugs = new Set<string>();
  const pluginRegex = /\/wp-content\/plugins\/([^/?#]+)\//i;
  doc.querySelectorAll('link[href], script[src]').forEach((el) => {
    const raw = el.getAttribute('href') || el.getAttribute('src') || '';
    const match = pluginRegex.exec(raw);
    if (match?.[1]) slugs.add(match[1]);
  });

  let isHttps = false;
  try {
    isHttps = new URL(finalUrl).protocol === 'https:';
  } catch {
    isHttps = finalUrl.startsWith('https://');
  }

  return {
    url: finalUrl,
    isHttps,
    meta: Boolean(metaEl),
    api,
    dir,
    exposedInMeta: Boolean(metaEl),
    version: versionMatch?.[1] ?? assetVersion,
    publicPluginSlugs: Array.from(slugs).sort(),
  };
}

/**
 * Fetches the public WordPress Home URL (root or subdirectory) with credentials omitted,
 * so diagnostics always evaluate the real public homepage rather than wp-admin or inner pages.
 */
export async function fetchHomeDiagnostics(wpBase: string): Promise<HomeDiagnostics | null> {
  if (!wpBase) return null;
  const homeUrl = ensureSlash(wpBase);
  try {
    const res = await fetch(homeUrl, {
      method: 'GET',
      credentials: 'omit',
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    return parseHomeHtmlDiagnostics(html, res.url || homeUrl);
  } catch {
    return null;
  }
}

export async function inspectPublicWpVersion(tabId: number): Promise<{
  version: string | null;
  exposedInMeta: boolean;
}> {
  const res = await executeInTab<{ version: string | null; exposedInMeta: boolean }>({
    tabId,
    func: () => {
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="generator"][content*="WordPress"]',
      );
      if (!meta) return { version: null, exposedInMeta: false };
      const match = /WordPress\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i.exec(meta.content);
      return {
        version: match?.[1] ?? null,
        exposedInMeta: true,
      };
    },
  });

  return res ?? { version: null, exposedInMeta: false };
}

export async function fetchAdminWpVersion(wpBase: string): Promise<{
  current: string | null;
  latest: string | null;
  updateAvailable: boolean;
}> {
  if (!wpBase) return { current: null, latest: null, updateAvailable: false };
  try {
    const res = await fetch(`${ensureSlash(wpBase)}wp-admin/plugins.php`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok || res.url.includes('wp-login.php')) {
      return { current: null, latest: null, updateAvailable: false };
    }
    return parseWpVersionFromAdminHtml(await res.text());
  } catch {
    return { current: null, latest: null, updateAvailable: false };
  }
}

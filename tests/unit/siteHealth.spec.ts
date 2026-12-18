import { describe, expect, it } from 'vitest';
import {
  evaluateSiteHealth,
  parseHomeHtmlDiagnostics,
  parseWpVersionFromAdminHtml,
  parseWpVersionFromFeedOrReadme,
} from '@/features/wordpress/siteHealth.service';
import type { InstalledPlugin } from '@/features/wordpress/installedPlugins.service';

function makePlugin(overrides: Partial<InstalledPlugin> = {}): InstalledPlugin {
  return {
    pluginFile: 'sample/sample.php',
    slug: 'sample',
    name: 'Sample Plugin',
    version: '1.0.0',
    description: '',
    active: true,
    hasUpdate: false,
    newVersion: null,
    activateUrl: null,
    deactivateUrl: null,
    deleteUrl: null,
    updateUrl: null,
    ...overrides,
  };
}

describe('siteHealth.service', () => {
  it('marks an up-to-date HTTPS site with security plugin as healthy', () => {
    const report = evaluateSiteHealth({
      isHttps: true,
      authenticated: true,
      wpVersion: {
        current: '6.7.1',
        latest: null,
        updateAvailable: false,
        exposedInMeta: false,
      },
      plugins: [
        makePlugin({ slug: 'wordfence', name: 'Wordfence Security', active: true }),
        makePlugin({ slug: 'litespeed-cache', name: 'LiteSpeed Cache', active: true }),
      ],
    });

    expect(report.level).toBe('healthy');
    expect(report.score).toBe(100);
    expect(report.stats.outdatedPlugins).toBe(0);
  });

  it('marks a site without HTTPS or with outdated core + plugins as critical', () => {
    const report = evaluateSiteHealth({
      isHttps: false,
      authenticated: true,
      wpVersion: {
        current: '6.4.0',
        latest: '6.7.1',
        updateAvailable: true,
        exposedInMeta: true,
      },
      plugins: [
        makePlugin({ slug: 'a', hasUpdate: true }),
        makePlugin({ slug: 'b', hasUpdate: true }),
        makePlugin({ slug: 'c', hasUpdate: true }),
      ],
    });

    expect(report.level).toBe('critical');
    expect(report.score).toBeLessThan(50);
    expect(report.findings.some((f) => f.id === 'https' && f.severity === 'critical')).toBe(true);
    expect(report.findings.some((f) => f.id === 'wp-core' && f.severity === 'critical')).toBe(true);
    expect(
      report.findings.some((f) => f.id === 'plugins-outdated' && f.severity === 'critical'),
    ).toBe(true);
  });

  it('parses WP version and update nag from wp-admin HTML', () => {
    const upToDate = parseWpVersionFromAdminHtml(
      '<html><body><p id="footer-upgrade">Versão 6.7.1</p></body></html>',
    );
    expect(upToDate.current).toBe('6.7.1');
    expect(upToDate.updateAvailable).toBe(false);

    const outdated = parseWpVersionFromAdminHtml(
      '<html><body><div class="update-nag"><a href="update-core.php">WordPress 6.7.2 está disponível!</a></div><p id="footer-upgrade">Obtenha a versão 6.7.2</p></body></html>',
    );
    expect(outdated.updateAvailable).toBe(true);
    expect(outdated.latest).toBe('6.7.2');
  });

  it('parses public homepage diagnostics including exposed version and plugin slugs', () => {
    const homeHtml = `
      <html>
        <head>
          <meta name="generator" content="WordPress 6.6.2" />
          <link rel="https://api.w.org/" href="https://empresa.com.br/blog/wp-json/" />
          <link rel="stylesheet" href="https://empresa.com.br/blog/wp-content/plugins/elementor/assets/css/frontend.css" />
          <script src="https://empresa.com.br/blog/wp-content/plugins/seo-by-rank-math/assets/js/app.js"></script>
        </head>
        <body></body>
      </html>
    `;

    const diag = parseHomeHtmlDiagnostics(homeHtml, 'https://empresa.com.br/blog/');
    expect(diag.isHttps).toBe(true);
    expect(diag.meta).toBe(true);
    expect(diag.api).toBe(true);
    expect(diag.dir).toBe(true);
    expect(diag.exposedInMeta).toBe(true);
    expect(diag.version).toBe('6.6.2');
    expect(diag.publicPluginSlugs).toEqual(['elementor', 'seo-by-rank-math']);
  });

  it('extracts WP version from core admin/home assets and RSS feed when footer/meta are hidden', () => {
    const hiddenFooterAdmin = `
      <html>
        <head>
          <link rel="stylesheet" href="/wp-admin/load-styles.php?c=0&dir=ltr&load=common&ver=6.7.1" />
        </head>
        <body><p id="footer-upgrade"></p></body>
      </html>
    `;
    expect(parseWpVersionFromAdminHtml(hiddenFooterAdmin).current).toBe('6.7.1');

    const hiddenMetaHome = `
      <html>
        <head>
          <link rel="stylesheet" href="https://site.com/wp-includes/css/dist/block-library/style.min.css?ver=6.6.1" />
        </head>
        <body></body>
      </html>
    `;
    const homeDiag = parseHomeHtmlDiagnostics(hiddenMetaHome, 'https://site.com/');
    expect(homeDiag.exposedInMeta).toBe(false);
    expect(homeDiag.version).toBe('6.6.1');

    expect(
      parseWpVersionFromFeedOrReadme(
        '<rss><channel><generator>https://wordpress.org/?v=6.5.5</generator></channel></rss>',
      ),
    ).toBe('6.5.5');
  });
});

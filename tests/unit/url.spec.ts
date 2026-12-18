import { describe, expect, it } from 'vitest';
import {
  ensureSlash,
  extractWordPressBaseUrlFromSignals,
  getPathRelativeToWpBase,
  getWordPressBaseUrl,
  parseHttpUrl,
} from '@/shared/url';

describe('url helpers', () => {
  it('ensures trailing slash', () => {
    expect(ensureSlash('https://example.com')).toBe('https://example.com/');
    expect(ensureSlash('https://example.com/')).toBe('https://example.com/');
    expect(ensureSlash('')).toBe('');
  });

  it('extracts WordPress base URL for root and subdirectory installs', () => {
    expect(getWordPressBaseUrl(new URL('https://site.com/sobre/'))).toBe('https://site.com/');
    expect(getWordPressBaseUrl(new URL('https://site.com/blog/wp-admin/edit.php'))).toBe(
      'https://site.com/blog/',
    );
    expect(getWordPressBaseUrl(null)).toBe('');
  });

  it('detects subdirectory WordPress base URL from DOM signals before querying', () => {
    // From REST API link in subdirectory
    expect(
      extractWordPressBaseUrlFromSignals({
        currentUrl: 'https://empresa.com.br/blog/meu-post-legal/',
        apiHref: 'https://empresa.com.br/blog/wp-json/',
      }),
    ).toBe('https://empresa.com.br/blog/');

    // From nested subdirectory via ?rest_route=/
    expect(
      extractWordPressBaseUrlFromSignals({
        currentUrl: 'https://empresa.com.br/pt/blog/post/',
        apiHref: 'https://empresa.com.br/pt/blog/?rest_route=/',
      }),
    ).toBe('https://empresa.com.br/pt/blog/');

    // From /wp-content/ asset when API link is absent, ignoring external CDN
    expect(
      extractWordPressBaseUrlFromSignals({
        currentUrl: 'https://empresa.com.br/blog/artigo/',
        assetUrls: [
          'https://cdn.externo.com/wp-content/themes/x/style.css',
          'https://empresa.com.br/blog/wp-content/themes/meu-tema/style.css',
        ],
      }),
    ).toBe('https://empresa.com.br/blog/');

    // From EditURI xmlrpc.php
    expect(
      extractWordPressBaseUrlFromSignals({
        currentUrl: 'https://empresa.com.br/noticias/2026/',
        editUriHref: 'https://empresa.com.br/noticias/xmlrpc.php?rsd',
      }),
    ).toBe('https://empresa.com.br/noticias/');
  });

  it('computes relative slug for subdirectory WordPress redirects', () => {
    expect(
      getPathRelativeToWpBase(
        new URL('https://empresa.com.br/blog/pagina-antiga/'),
        'https://empresa.com.br/blog/',
      ),
    ).toBe('/pagina-antiga/');
  });

  it('accepts only http/https URLs', () => {
    expect(parseHttpUrl('https://example.com')?.hostname).toBe('example.com');
    expect(parseHttpUrl('chrome://extensions/')).toBeNull();
    expect(parseHttpUrl('about:blank')).toBeNull();
  });
});

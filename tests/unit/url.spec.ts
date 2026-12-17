import { describe, expect, it } from 'vitest';
import { ensureSlash, getWordPressBaseUrl, parseHttpUrl } from '@/shared/url';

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

  it('accepts only http/https URLs', () => {
    expect(parseHttpUrl('https://example.com')?.hostname).toBe('example.com');
    expect(parseHttpUrl('chrome://extensions/')).toBeNull();
    expect(parseHttpUrl('about:blank')).toBeNull();
  });
});

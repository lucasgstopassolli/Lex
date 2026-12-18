import { describe, expect, it, vi } from 'vitest';
import {
  fetchRandomVerse,
  formatVerseForClipboard,
  getBibleChapterUrl,
} from '@/features/home/bible.api';

describe('bible.api', () => {
  it('loads a verse from Bolls Life API when available', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { pk: 1, verse: 5, text: 'Confia no Senhor de todo o teu coração.' },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const verse = await fetchRandomVerse(3000);
    expect(verse.content).toBe('Confia no Senhor de todo o teu coração.');
    expect(['Salmos', 'Provérbios', 'Eclesiastes']).toContain(verse.book);
    fetchSpy.mockRestore();
  });

  it('falls back to offline curated verse when APIs fail', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    const verse = await fetchRandomVerse(1000);
    expect(verse.content.length).toBeGreaterThan(10);
    expect(formatVerseForClipboard(verse)).toContain(verse.book);
    expect(getBibleChapterUrl(verse)).toMatch(/^https:\/\/www\.bibliaonline\.com\.br\/ara\//);
    fetchSpy.mockRestore();
  });
});

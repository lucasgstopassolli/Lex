import { describe, expect, it } from 'vitest';
import { getStorageValue, mapLegacyTabsToRoute, runMigrations } from '@/shared/storage';
import { legacyNotesFixture, legacyStorageFixture } from '../fixtures/legacy-data';

describe('v1 -> v2 migration', () => {
  it('migrates legacy localStorage notes to chrome.storage.local with backup and sanitization', async () => {
    localStorage.setItem('notes', JSON.stringify(legacyNotesFixture));
    await chrome.storage.local.set(legacyStorageFixture);

    await runMigrations();

    const notes = await getStorageValue('notes');
    expect(notes).toHaveLength(3);
    expect(notes[2]?.content).not.toContain('onerror');
    expect(localStorage.getItem('notes_backup_v1')).toBeTruthy();

    const lastRoute = await getStorageValue('uiLastRoute');
    expect(lastRoute).toBe('/wordpress/plugins');

    const version = await getStorageValue('schemaVersion');
    expect(version).toBe(2);
  });

  it('maps legacy tab IDs to Vue routes', () => {
    expect(mapLegacyTabsToRoute({ lastMainTab: 'but-initial-tab' })).toBe('/');
    expect(
      mapLegacyTabsToRoute({ lastMainTab: 'but-design-tab', lastDesignTab: 'but-contrast-checker-tab' }),
    ).toBe('/design/contrast');
    expect(mapLegacyTabsToRoute({ lastMainTab: 'but-tools-tab' })).toBe('/tools');
  });
});

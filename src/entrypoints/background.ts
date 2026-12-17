import { runMigrations, getStorageValue } from '@/shared/storage';
import type { ExtensionMessage, ExtensionMessageResponse } from '@/types/messages';

const WP_ISLAND_SCRIPT_ID = 'lex-wp-admin-island';

async function syncWpIslandRegistration(matches: string[]): Promise<void> {
  if (!chrome.scripting?.registerContentScripts) return;

  try {
    await chrome.scripting.unregisterContentScripts({ ids: [WP_ISLAND_SCRIPT_ID] });
  } catch {
    // Script was not registered yet
  }

  if (matches.length === 0) return;

  await chrome.scripting.registerContentScripts([
    {
      id: WP_ISLAND_SCRIPT_ID,
      matches,
      js: ['wp-admin-island.js'],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
}

async function restoreDynamicScripts(): Promise<void> {
  const enableAll = await getStorageValue('enableAllWpAdmin');
  if (enableAll) {
    await syncWpIslandRegistration(['*://*/wp-admin/edit.php*', '*://*/*/wp-admin/edit.php*']);
    return;
  }

  const origins = await getStorageValue('authorizedWpOrigins');
  if (origins.length > 0) {
    const patterns = origins.flatMap((origin) => {
      const clean = origin.replace(/\/+$/, '');
      return [`${clean}/wp-admin/edit.php*`, `${clean}/*/wp-admin/edit.php*`];
    });
    await syncWpIslandRegistration(patterns);
  }
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install' || details.reason === 'update') {
      void runMigrations().then(() => restoreDynamicScripts());
    }
  });

  chrome.runtime.onStartup.addListener(() => {
    void restoreDynamicScripts();
  });

  chrome.runtime.onMessage.addListener(
    (
      message: ExtensionMessage,
      _sender,
      sendResponse: (response: ExtensionMessageResponse) => void,
    ) => {
      if (!message || typeof message !== 'object' || !('type' in message)) {
        return false;
      }

      if (message.type === 'CREATE_NEW_TAB') {
        if (message.url) {
          void chrome.tabs.create({ url: message.url, active: message.active ?? false });
        }
        sendResponse({ ok: true });
        return false;
      }

      if (message.type === 'REGISTER_WP_ISLAND') {
        void syncWpIslandRegistration(message.origins)
          .then(() => sendResponse({ ok: true }))
          .catch((error: unknown) =>
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : 'Failed to register script',
            }),
          );
        return true;
      }

      if (message.type === 'UNREGISTER_WP_ISLAND') {
        void syncWpIslandRegistration([])
          .then(() => sendResponse({ ok: true }))
          .catch((error: unknown) =>
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : 'Failed to unregister script',
            }),
          );
        return true;
      }

      return false;
    },
  );
});

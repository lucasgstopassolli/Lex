import { runMigrations, getStorageValue } from '@/shared/storage';
import { openExtensionPage } from '@/shared/chrome/tabs';
import { installPluginInWpAdmin, viewPluginInWpAdmin } from '@/features/wordpress/wp.service';
import {
  deleteInstalledPlugin,
  toggleInstalledPlugin,
} from '@/features/wordpress/installedPlugins.service';
import type { ExtensionMessage, ExtensionMessageResponse } from '@/types/messages';

const WP_ISLAND_SCRIPT_ID = 'lex-wp-admin-island';

async function setActionBadge(text: string, color: string, clearAfterMs = 0): Promise<void> {
  if (!chrome.action?.setBadgeText) return;
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  if (clearAfterMs > 0) {
    setTimeout(() => {
      void chrome.action.setBadgeText({ text: '' });
    }, clearAfterMs);
  }
}

async function runBackgroundTask<T extends { ok: boolean }>(task: () => Promise<T>): Promise<T> {
  await setActionBadge('...', '#525bff');
  try {
    const result = await task();
    await setActionBadge(result.ok ? '✓' : '!', result.ok ? '#34d399' : '#fb7185', 2600);
    return result;
  } catch (error) {
    await setActionBadge('!', '#fb7185', 2600);
    throw error;
  }
}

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
  await syncWpIslandRegistration([]);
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

  chrome.commands.onCommand.addListener((command) => {
    if (command === 'open-notes') {
      void openExtensionPage('notes.html');
    }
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

      // WordPress long-running operations execute in Service Worker so closing popup never aborts them
      if (message.type === 'VIEW_WP_PLUGIN') {
        void runBackgroundTask(() =>
          viewPluginInWpAdmin(message.plugin, message.wpBase, message.tabId),
        )
          .then((res) =>
            sendResponse(res.ok ? { ok: true } : { ok: false, errorKey: res.errorKey }),
          )
          .catch(() => sendResponse({ ok: false, errorKey: 'unexpectedError' }));
        return true;
      }

      if (message.type === 'INSTALL_WP_PLUGIN') {
        void runBackgroundTask(() =>
          installPluginInWpAdmin(message.plugin, message.wpBase, message.tabId),
        )
          .then((res) =>
            sendResponse(res.ok ? { ok: true } : { ok: false, errorKey: res.errorKey }),
          )
          .catch(() => sendResponse({ ok: false, errorKey: 'unexpectedError' }));
        return true;
      }

      if (message.type === 'TOGGLE_WP_PLUGIN') {
        void runBackgroundTask(async () => ({ ok: await toggleInstalledPlugin(message.plugin) }))
          .then((res) => sendResponse(res))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }

      if (message.type === 'DELETE_WP_PLUGIN') {
        void runBackgroundTask(async () => ({ ok: await deleteInstalledPlugin(message.plugin) }))
          .then((res) => sendResponse(res))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }

      return false;
    },
  );
});

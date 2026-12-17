import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { sendRuntimeMessage } from '@/shared/chrome/messaging';
import {
  hasAllUrlsPermission,
  requestAllUrlsPermission,
  removeAllUrlsPermission,
  requestHostPermission,
  removeHostPermission,
} from '@/shared/chrome/permissions';

export const useSettingsStore = defineStore('settings', () => {
  const authorizedWpOrigins = ref<string[]>([]);
  const enableAllWpAdmin = ref(false);
  const loaded = ref(false);

  async function load(): Promise<void> {
    authorizedWpOrigins.value = await getStorageValue('authorizedWpOrigins');
    const savedAll = await getStorageValue('enableAllWpAdmin');
    const hasAll = await hasAllUrlsPermission();
    enableAllWpAdmin.value = savedAll && hasAll;
    loaded.value = true;
  }

  async function syncContentScripts(): Promise<void> {
    if (enableAllWpAdmin.value) {
      await sendRuntimeMessage({
        type: 'REGISTER_WP_ISLAND',
        origins: ['*://*/wp-admin/edit.php*', '*://*/*/wp-admin/edit.php*'],
      });
      return;
    }

    if (authorizedWpOrigins.value.length > 0) {
      const patterns = authorizedWpOrigins.value.flatMap((origin) => {
        const clean = origin.replace(/\/+$/, '');
        return [`${clean}/wp-admin/edit.php*`, `${clean}/*/wp-admin/edit.php*`];
      });
      await sendRuntimeMessage({
        type: 'REGISTER_WP_ISLAND',
        origins: patterns,
      });
    } else {
      await sendRuntimeMessage({ type: 'UNREGISTER_WP_ISLAND' });
    }
  }

  async function authorizeOrigin(origin: string): Promise<boolean> {
    const granted = await requestHostPermission(origin);
    if (!granted) return false;
    if (!authorizedWpOrigins.value.includes(origin)) {
      authorizedWpOrigins.value = [...authorizedWpOrigins.value, origin];
      await setStorageValue('authorizedWpOrigins', authorizedWpOrigins.value);
    }
    await syncContentScripts();
    return true;
  }

  async function revokeOrigin(origin: string): Promise<void> {
    authorizedWpOrigins.value = authorizedWpOrigins.value.filter((o) => o !== origin);
    await setStorageValue('authorizedWpOrigins', authorizedWpOrigins.value);
    await removeHostPermission(origin).catch(() => {});
    await syncContentScripts();
  }

  async function setEnableAllWpAdmin(enabled: boolean): Promise<boolean> {
    if (enabled) {
      const granted = await requestAllUrlsPermission();
      if (!granted) return false;
      enableAllWpAdmin.value = true;
      await setStorageValue('enableAllWpAdmin', true);
      await syncContentScripts();
      return true;
    } else {
      enableAllWpAdmin.value = false;
      await setStorageValue('enableAllWpAdmin', false);
      await removeAllUrlsPermission().catch(() => {});
      await syncContentScripts();
      return true;
    }
  }

  return {
    authorizedWpOrigins,
    enableAllWpAdmin,
    loaded,
    load,
    authorizeOrigin,
    revokeOrigin,
    setEnableAllWpAdmin,
    syncContentScripts,
  };
});

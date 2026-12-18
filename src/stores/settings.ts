import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { sendRuntimeMessage } from '@/shared/chrome/messaging';

export const useSettingsStore = defineStore('settings', () => {
  const enableAllWpAdmin = ref(true);
  const loaded = ref(false);

  async function load(): Promise<void> {
    enableAllWpAdmin.value = await getStorageValue('enableAllWpAdmin');
    loaded.value = true;
  }

  async function syncContentScripts(): Promise<void> {
    if (enableAllWpAdmin.value) {
      await sendRuntimeMessage({
        type: 'REGISTER_WP_ISLAND',
        origins: ['*://*/wp-admin/edit.php*', '*://*/*/wp-admin/edit.php*'],
      });
    } else {
      await sendRuntimeMessage({ type: 'UNREGISTER_WP_ISLAND' });
    }
  }

  async function setEnableAllWpAdmin(enabled: boolean): Promise<boolean> {
    enableAllWpAdmin.value = enabled;
    await setStorageValue('enableAllWpAdmin', enabled);
    await syncContentScripts();
    return true;
  }

  return {
    enableAllWpAdmin,
    loaded,
    load,
    setEnableAllWpAdmin,
    syncContentScripts,
  };
});

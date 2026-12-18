import { defineStore } from 'pinia';
import { reactive } from 'vue';
import type { ActiveTabContext } from '@/types/models';
import { getActiveTab } from '@/shared/chrome/tabs';
import { parseHttpUrl } from '@/shared/url';
import { detectWordPressInTab } from '@/features/wordpress/wp.service';

export const useTabStore = defineStore('tab', () => {
  const context = reactive<ActiveTabContext>({
    tabId: null,
    url: null,
    origin: null,
    hostname: null,
    pathname: null,
    favIconUrl: null,
    isHttp: false,
    wpDetection: null,
    wpBaseUrl: null,
    isWordPress: false,
    detectingWp: false,
  });

  async function refreshTab(runWpDetection = true): Promise<void> {
    const tab = await getActiveTab();
    const parsed = parseHttpUrl(tab?.url);

    context.tabId = tab?.id ?? null;
    context.url = tab?.url ?? null;
    context.favIconUrl = tab?.favIconUrl ?? null;

    if (parsed) {
      context.origin = parsed.origin;
      context.hostname = parsed.hostname;
      context.pathname = parsed.pathname;
      context.isHttp = true;
    } else {
      context.origin = null;
      context.hostname = null;
      context.pathname = null;
      context.isHttp = false;
      context.wpDetection = null;
      context.wpBaseUrl = null;
      context.isWordPress = false;
    }

    if (runWpDetection && context.isHttp && context.tabId !== null) {
      await runWordPressDetection();
    }
  }

  async function runWordPressDetection(): Promise<void> {
    if (!context.isHttp || context.tabId === null) {
      context.wpDetection = null;
      context.wpBaseUrl = null;
      context.isWordPress = false;
      return;
    }

    context.detectingWp = true;
    try {
      const result = await detectWordPressInTab(context.tabId);
      context.wpDetection = result;
      context.wpBaseUrl = result?.wpBaseUrl ?? null;
      context.isWordPress = Boolean(result && (result.meta || result.api || result.dir));
    } catch {
      context.wpDetection = null;
      context.wpBaseUrl = null;
      context.isWordPress = false;
    } finally {
      context.detectingWp = false;
    }
  }

  return {
    context,
    refreshTab,
    runWordPressDetection,
  };
});

import { parseHttpUrl } from '@/shared/url';

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab ?? null;
}

export async function getActiveTabUrl(): Promise<URL | null> {
  const tab = await getActiveTab();
  return parseHttpUrl(tab?.url);
}

export async function createBackgroundTab(url: string): Promise<chrome.tabs.Tab | null> {
  if (!url) return null;
  return chrome.tabs.create({ url, active: false });
}

export async function openExtensionPage(path: string): Promise<chrome.tabs.Tab> {
  const url = chrome.runtime.getURL(path.replace(/^\/+/, ''));
  return chrome.tabs.create({ url, active: true });
}

export function waitForTabComplete(tabId: number, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timeoutId);
    };

    const listener = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        cleanup();
        resolve();
      }
    };

    const timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for tab ${tabId} to finish loading.`));
    }, timeoutMs);

    chrome.tabs.onUpdated.addListener(listener);
  });
}

export async function executeInTab<TResult, TArgs extends unknown[] = []>(options: {
  tabId: number;
  func: (...args: TArgs) => TResult | Promise<TResult>;
  args?: TArgs;
  world?: chrome.scripting.ExecutionWorld;
}): Promise<TResult | null> {
  const injection = {
    target: { tabId: options.tabId },
    func: options.func,
    ...(options.args ? { args: options.args } : {}),
    ...(options.world ? { world: options.world } : {}),
  } as chrome.scripting.ScriptInjection<TArgs, TResult>;

  const results = await chrome.scripting.executeScript(injection);
  return (results[0]?.result as TResult | undefined) ?? null;
}

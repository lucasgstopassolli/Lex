import { executeInTab, getActiveTab } from '@/shared/chrome/tabs';
import { isHttpUrl } from '@/shared/url';

export async function applyDesignMode(enabled: boolean): Promise<boolean> {
  const tab = await getActiveTab();
  if (!tab?.id || !isHttpUrl(tab.url)) {
    return false;
  }

  await executeInTab({
    tabId: tab.id,
    args: [enabled],
    func: (shouldEnable: boolean) => {
      if (shouldEnable) {
        document.designMode = 'on';
      } else {
        document.designMode = 'off';
        document.querySelectorAll('[contenteditable="true"]').forEach((el) => {
          el.setAttribute('contenteditable', 'false');
        });
        if (
          document.activeElement instanceof HTMLElement &&
          document.activeElement !== document.body
        ) {
          document.activeElement.blur();
        }
      }
      return true;
    },
  });

  return true;
}

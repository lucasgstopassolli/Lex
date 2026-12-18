import { openExtensionPage } from '@/shared/chrome/tabs';

export function createOrbitTapTrigger(onUnlock?: () => void, requiredTaps = 5, windowMs = 1600) {
  let count = 0;
  let lastTapAt = 0;

  return (): boolean => {
    const now = Date.now();
    if (now - lastTapAt > windowMs) {
      count = 0;
    }
    lastTapAt = now;
    count += 1;

    if (count >= requiredTaps) {
      count = 0;
      if (onUnlock) {
        onUnlock();
      } else {
        void openExtensionPage('notes.html?view=orbit');
      }
      return true;
    }

    return false;
  };
}

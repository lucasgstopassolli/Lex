import { getOriginPattern } from '@/shared/url';

export async function hasHostPermission(origin: string): Promise<boolean> {
  if (!chrome.permissions?.contains) return false;
  return chrome.permissions.contains({ origins: [getOriginPattern(origin)] });
}

export async function requestHostPermission(origin: string): Promise<boolean> {
  if (!chrome.permissions?.request) return false;
  return chrome.permissions.request({ origins: [getOriginPattern(origin)] });
}

export async function removeHostPermission(origin: string): Promise<boolean> {
  if (!chrome.permissions?.remove) return false;
  return chrome.permissions.remove({ origins: [getOriginPattern(origin)] });
}

export async function hasAllUrlsPermission(): Promise<boolean> {
  if (!chrome.permissions?.contains) return false;
  return chrome.permissions.contains({ origins: ['<all_urls>'] });
}

export async function requestAllUrlsPermission(): Promise<boolean> {
  if (!chrome.permissions?.request) return false;
  return chrome.permissions.request({ origins: ['<all_urls>'] });
}

export async function removeAllUrlsPermission(): Promise<boolean> {
  if (!chrome.permissions?.remove) return false;
  return chrome.permissions.remove({ origins: ['<all_urls>'] });
}

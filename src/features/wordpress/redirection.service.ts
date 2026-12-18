import { executeInTab, getActiveTab, waitForTabComplete } from '@/shared/chrome/tabs';
import { ensureSlash } from '@/shared/url';
import { resolveActiveWordPressBaseUrl } from './wp.service';

export interface RedirectPayload {
  id: number;
  url: string;
  title: string;
  match_data: {
    source: {
      flag_regex: boolean;
      flag_trailing: boolean;
      flag_case: boolean;
      flag_query: 'exact';
    };
    options: Record<string, never>;
  };
  match_type: 'url';
  action_type: 'url';
  position: number;
  group_id: number;
  action_code: 301;
  action_data: { url: string };
}

export function buildRedirectionPayload(inputUrl: string, outputUrl: string): RedirectPayload {
  return {
    id: 0,
    url: inputUrl,
    title: '',
    match_data: {
      source: {
        flag_regex: false,
        flag_trailing: true,
        flag_case: true,
        flag_query: 'exact',
      },
      options: {},
    },
    match_type: 'url',
    action_type: 'url',
    position: 0,
    group_id: 1,
    action_code: 301,
    action_data: { url: outputUrl },
  };
}

export async function checkRedirectionPluginActive(wpBase: string): Promise<boolean> {
  if (!wpBase) return false;
  try {
    const checkUrl = `${ensureSlash(wpBase)}wp-admin/tools.php?page=redirection.php`;
    const response = await fetch(checkUrl, { method: 'GET', credentials: 'include' });
    return response.ok && response.status === 200;
  } catch {
    return false;
  }
}

export type CreateRedirectOutcome =
  | { ok: true }
  | { ok: false; errorKey: 'domainNotAvailable' | 'noActiveTab' | 'redirectError' };

export async function createWordPressRedirect(
  inputUrl: string,
  outputUrl: string,
  knownWpBase?: string | null,
): Promise<CreateRedirectOutcome> {
  try {
    const wpBase = knownWpBase || (await resolveActiveWordPressBaseUrl());
    if (!wpBase) return { ok: false, errorKey: 'domainNotAvailable' };

    const tab = await getActiveTab();
    if (!tab?.id) return { ok: false, errorKey: 'noActiveTab' };

    const redirectionAdminUrl = `${ensureSlash(wpBase)}wp-admin/tools.php?page=redirection.php`;
    await chrome.tabs.update(tab.id, { url: redirectionAdminUrl });
    await waitForTabComplete(tab.id);

    const nonce = await executeInTab<string>({
      tabId: tab.id,
      world: 'MAIN',
      func: () => {
        const win = window as unknown as {
          Redirectioni10n?: { api?: { WP_API_nonce?: string } };
        };
        return win.Redirectioni10n?.api?.WP_API_nonce ?? '';
      },
    });

    if (!nonce) {
      return { ok: false, errorKey: 'redirectError' };
    }

    const payload = buildRedirectionPayload(inputUrl, outputUrl);
    const endpoint = `${ensureSlash(wpBase)}wp-json/redirection/v1/redirect/`;

    const postOk = await executeInTab<boolean, [string, string, RedirectPayload]>({
      tabId: tab.id,
      world: 'MAIN',
      args: [endpoint, nonce, payload],
      func: async (url: string, wpNonce: string, body: RedirectPayload) => {
        try {
          const response = await fetch(url, {
            method: 'POST',
            mode: 'cors',
            credentials: 'include',
            headers: {
              accept: 'application/json, */*;q=0.1',
              'content-type': 'application/json; charset=utf-8',
              'x-wp-nonce': wpNonce,
            },
            body: JSON.stringify(body),
          });
          if (!response.ok) return false;
          window.location.reload();
          return true;
        } catch {
          return false;
        }
      },
    });

    return postOk ? { ok: true } : { ok: false, errorKey: 'redirectError' };
  } catch {
    return { ok: false, errorKey: 'redirectError' };
  }
}

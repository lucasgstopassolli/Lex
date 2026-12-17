import type { ExtensionMessage, ExtensionMessageResponse } from '@/types/messages';

export async function sendRuntimeMessage(
  message: ExtensionMessage,
): Promise<ExtensionMessageResponse> {
  try {
    const response = (await chrome.runtime.sendMessage(message)) as
      | ExtensionMessageResponse
      | undefined;
    return response ?? { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown runtime messaging error',
    };
  }
}

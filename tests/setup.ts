import { beforeEach, vi } from 'vitest';

const storageBacking = new Map<string, unknown>();

const chromeMock = {
  storage: {
    local: {
      get: vi.fn(async (keys?: string | string[] | null) => {
        if (!keys) {
          return Object.fromEntries(storageBacking.entries());
        }
        const keyList = Array.isArray(keys) ? keys : [keys];
        const result: Record<string, unknown> = {};
        for (const k of keyList) {
          if (storageBacking.has(k)) {
            result[k] = storageBacking.get(k);
          }
        }
        return result;
      }),
      set: vi.fn(async (items: Record<string, unknown>) => {
        for (const [k, v] of Object.entries(items)) {
          storageBacking.set(k, v);
        }
      }),
      clear: vi.fn(async () => {
        storageBacking.clear();
      }),
    },
  },
  tabs: {
    query: vi.fn(async () => []),
    create: vi.fn(async () => ({})),
    update: vi.fn(async () => ({})),
    onUpdated: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
  scripting: {
    executeScript: vi.fn(async () => [{ result: null }]),
    insertCSS: vi.fn(async () => {}),
    registerContentScripts: vi.fn(async () => {}),
    unregisterContentScripts: vi.fn(async () => {}),
  },
  permissions: {
    contains: vi.fn(async () => false),
    request: vi.fn(async () => true),
    remove: vi.fn(async () => true),
  },
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://test-id/${path}`),
    sendMessage: vi.fn(async () => ({ ok: true })),
    onInstalled: { addListener: vi.fn() },
    onStartup: { addListener: vi.fn() },
    onMessage: { addListener: vi.fn() },
  },
};

Object.defineProperty(globalThis, 'chrome', {
  value: chromeMock,
  writable: true,
});

beforeEach(() => {
  storageBacking.clear();
  if (typeof localStorage !== 'undefined') {
    localStorage.clear();
  }
  vi.clearAllMocks();
});

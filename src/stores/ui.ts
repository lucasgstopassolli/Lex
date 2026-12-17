import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { ToastItem, ToastVariant } from '@/types/models';
import { alerts, type AlertKey } from '@/i18n/pt-BR';

let toastCounter = 0;

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<ToastItem[]>([]);
  const commandPaletteOpen = ref(false);
  const favoritesOpen = ref(false);

  function pushToast(options: {
    title?: string;
    message: string;
    variant?: ToastVariant;
    durationMs?: number;
  }): () => void {
    const id = `toast_${++toastCounter}_${Date.now()}`;
    const durationMs = options.durationMs ?? 2800;
    const item: ToastItem = {
      id,
      title: options.title,
      message: options.message,
      variant: options.variant ?? 'info',
      durationMs,
    };

    toasts.value.push(item);

    let timer: ReturnType<typeof setTimeout> | null = null;
    if (durationMs > 0) {
      timer = setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    }

    return () => {
      if (timer) clearTimeout(timer);
      dismissToast(id);
    };
  }

  function notify(key: AlertKey): () => void {
    const config = alerts[key];
    return pushToast({
      title: 'title' in config ? config.title : undefined,
      message: config.message,
      variant: config.variant,
      durationMs: config.durationMs,
    });
  }

  function dismissToast(id: string): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function openCommandPalette(): void {
    commandPaletteOpen.value = true;
  }

  function closeCommandPalette(): void {
    commandPaletteOpen.value = false;
  }

  function toggleCommandPalette(): void {
    commandPaletteOpen.value = !commandPaletteOpen.value;
  }

  return {
    toasts,
    commandPaletteOpen,
    favoritesOpen,
    pushToast,
    notify,
    dismissToast,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
  };
});

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import SideRail from '@/components/ui/SideRail.vue';
import TopBar from '@/components/ui/TopBar.vue';
import StatusBar from '@/components/ui/StatusBar.vue';
import ToastHost from '@/components/ui/ToastHost.vue';
import CommandPalette from '@/components/ui/CommandPalette.vue';
import { useTabStore } from '@/stores/tab';
import { useSettingsStore } from '@/stores/settings';
import { useFavoritesStore } from '@/stores/favorites';
import { useUiStore } from '@/stores/ui';
import { openExtensionPage } from '@/shared/chrome/tabs';

const router = useRouter();
const tabStore = useTabStore();
const settingsStore = useSettingsStore();
const favoritesStore = useFavoritesStore();
const ui = useUiStore();

function onGlobalKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  const isTyping =
    target?.tagName === 'INPUT' ||
    target?.tagName === 'TEXTAREA' ||
    target?.isContentEditable;

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    ui.toggleCommandPalette();
    return;
  }

  if (isTyping) return;

  if (event.key === '/') {
    event.preventDefault();
    ui.openCommandPalette();
    return;
  }

  if (event.key === '1') void router.push('/');
  else if (event.key === '2') void router.push('/wordpress');
  else if (event.key === '3') void router.push('/design');
  else if (event.key === '4') void router.push('/css');
  else if (event.key === '5') void router.push('/tools');
  else if (event.key === '6') void openExtensionPage('notes.html');
}

onMounted(() => {
  void tabStore.refreshTab(true);
  void settingsStore.load();
  void favoritesStore.load();
  window.addEventListener('keydown', onGlobalKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown);
});
</script>

<template>
  <div class="lex-backdrop flex h-[600px] w-[800px] overflow-hidden text-[var(--fg-0)]">
    <SideRail />

    <div class="flex min-w-0 flex-1 flex-col">
      <TopBar />

      <main class="flex-1 overflow-y-auto px-5 py-4">
        <RouterView />
      </main>

      <StatusBar />
    </div>

    <CommandPalette />
    <ToastHost />
  </div>
</template>

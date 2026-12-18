<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search, Globe } from 'lucide-vue-next';
import { pluginsCatalog } from '@/data/plugins';
import type { PluginCatalogItem } from '@/types/models';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import { sendRuntimeMessage } from '@/shared/chrome/messaging';
import type { AlertKey } from '@/i18n/pt-BR';
import PluginCard from './PluginCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const query = ref('');
const busySlug = ref<string | null>(null);

const filteredPlugins = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return pluginsCatalog;
  return pluginsCatalog.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q),
  );
});

async function handleInstall(plugin: PluginCatalogItem): Promise<void> {
  if (!tabStore.context.tabId || !tabStore.context.wpBaseUrl) {
    ui.notify('domainNotAvailable');
    return;
  }
  busySlug.value = plugin.slug;
  const dismiss = ui.notify('downloadPlugin');
  try {
    const res = await sendRuntimeMessage({
      type: 'INSTALL_WP_PLUGIN',
      tabId: tabStore.context.tabId,
      wpBase: tabStore.context.wpBaseUrl,
      plugin,
    });
    dismiss();
    if (!res.ok) ui.notify((res.errorKey as AlertKey) ?? 'unexpectedError');
  } finally {
    busySlug.value = null;
  }
}

async function handleView(plugin: PluginCatalogItem): Promise<void> {
  if (!tabStore.context.tabId || !tabStore.context.wpBaseUrl) {
    ui.notify('domainNotAvailable');
    return;
  }
  busySlug.value = plugin.slug;
  const dismiss = ui.notify('searchPlugin');
  try {
    const res = await sendRuntimeMessage({
      type: 'VIEW_WP_PLUGIN',
      tabId: tabStore.context.tabId,
      wpBase: tabStore.context.wpBaseUrl,
      plugin,
    });
    dismiss();
    if (!res.ok) ui.notify((res.errorKey as AlertKey) ?? 'unexpectedError');
  } finally {
    busySlug.value = null;
  }
}
</script>

<template>
  <div v-if="tabStore.context.detectingWp" class="space-y-3">
    <Skeleton v-for="n in 4" :key="n" height="68px" />
  </div>

  <EmptyState
    v-else-if="!tabStore.context.isWordPress"
    title="Site WordPress não detectado"
    description="Abra um site WordPress na aba ativa para visualizar e instalar plugins diretamente no wp-admin."
  >
    <template #icon>
      <Globe class="h-6 w-6" />
    </template>
  </EmptyState>

  <div v-else class="space-y-5">
    <BaseInput
      v-model="query"
      aria-label="Filtrar plugins"
      placeholder="Filtrar entre os 15 plugins essenciais..."
    >
      <template #prefix>
        <Search class="h-4 w-4" />
      </template>
    </BaseInput>

    <div class="draft-frame divide-y divide-[var(--line)]">
      <PluginCard
        v-for="plugin in filteredPlugins"
        :key="plugin.slug"
        :plugin="plugin"
        :busy="busySlug !== null"
        @install="handleInstall"
        @view="handleView"
      />
    </div>
  </div>
</template>

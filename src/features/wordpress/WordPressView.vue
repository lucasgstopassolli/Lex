<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { pluginsCatalog } from '@/data/plugins';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import DetectorPanel from './DetectorPanel.vue';
import PluginGrid from './PluginGrid.vue';
import RedirectForm from './RedirectForm.vue';

const route = useRoute();
const router = useRouter();

const activeTab = computed(() => {
  if (route.path.endsWith('/plugins')) return 'plugins';
  if (route.path.endsWith('/redirection')) return 'redirection';
  return 'overview';
});

function switchTab(tab: string): void {
  if (tab === 'plugins') void router.replace('/wordpress/plugins');
  else if (tab === 'redirection') void router.replace('/wordpress/redirection');
  else void router.replace('/wordpress');
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">WordPress</h1>
        <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
          Saúde do site, gerenciamento de plugins e Redirect 301
        </p>
      </div>

      <SegmentedControl
        :model-value="activeTab"
        :options="[
          { value: 'overview', label: 'Gerenciamento' },
          { value: 'plugins', label: 'Catálogo', badge: pluginsCatalog.length },
          { value: 'redirection', label: 'Redirect' },
        ]"
        @update:model-value="switchTab"
      />
    </div>

    <DetectorPanel v-if="activeTab === 'overview'" />
    <PluginGrid v-else-if="activeTab === 'plugins'" />
    <RedirectForm v-else />
  </div>
</template>

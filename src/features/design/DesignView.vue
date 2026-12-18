<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PagePalette from './PagePalette.vue';
import PageTypography from './PageTypography.vue';
import GridOverlay from './GridOverlay.vue';
import PageAssets from './PageAssets.vue';
import CssInspector from './CssInspector.vue';

type DesignTab = 'palette' | 'typography' | 'grid' | 'assets' | 'inspector';

interface TabDef {
  id: DesignTab;
  label: string;
  path: string;
}

const TABS: TabDef[] = [
  { id: 'palette', label: 'Paleta', path: '/design' },
  { id: 'typography', label: 'Tipografia', path: '/design/typography' },
  { id: 'grid', label: 'Grid', path: '/design/grid' },
  { id: 'assets', label: 'SVGs & Imgs', path: '/design/assets' },
  { id: 'inspector', label: 'Inspetor CSS', path: '/design/inspector' },
];

const route = useRoute();
const router = useRouter();

const activeTab = computed<DesignTab>(() => {
  const match = TABS.find((t) => t.path === route.path);
  return match?.id ?? 'palette';
});

function switchTab(path: string): void {
  void router.replace(path);
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">Design</h1>
      <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
        Inspeção visual da página ativa: paleta, tipografia, grid, assets e CSS ao vivo
      </p>
    </div>

    <div class="flex items-center gap-1 border-b border-[var(--line)]">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        class="relative px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
        :class="
          activeTab === tab.id
            ? 'text-[var(--fg-0)]'
            : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
        "
        @click="switchTab(tab.path)"
      >
        {{ tab.label }}
        <span
          v-if="activeTab === tab.id"
          class="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-[var(--lex-400)]"
        />
      </button>
    </div>

    <PagePalette v-if="activeTab === 'palette'" />
    <PageTypography v-else-if="activeTab === 'typography'" />
    <GridOverlay v-else-if="activeTab === 'grid'" />
    <PageAssets v-else-if="activeTab === 'assets'" />
    <CssInspector v-else />
  </div>
</template>

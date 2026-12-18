<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import PagePalette from './PagePalette.vue';
import ContrastChecker from './ContrastChecker.vue';
import GradientGenerator from './GradientGenerator.vue';

const route = useRoute();
const router = useRouter();

const activeTab = computed(() => {
  if (route.path.endsWith('/contrast')) return 'contrast';
  if (route.path.endsWith('/gradient')) return 'gradient';
  return 'palette';
});

function switchTab(tab: string): void {
  if (tab === 'contrast') void router.replace('/design/contrast');
  else if (tab === 'gradient') void router.replace('/design/gradient');
  else void router.replace('/design');
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">Design &amp; CSS</h1>
        <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
          Paleta de cores da página, contraste WCAG e gradientes
        </p>
      </div>

      <SegmentedControl
        :model-value="activeTab"
        :options="[
          { value: 'palette', label: 'Paleta' },
          { value: 'contrast', label: 'Contraste' },
          { value: 'gradient', label: 'Gradiente' },
        ]"
        @update:model-value="switchTab"
      />
    </div>

    <PagePalette v-if="activeTab === 'palette'" />
    <ContrastChecker v-else-if="activeTab === 'contrast'" />
    <GradientGenerator v-else />
  </div>
</template>

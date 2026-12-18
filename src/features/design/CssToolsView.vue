<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ContrastChecker from './ContrastChecker.vue';
import GradientGenerator from './GradientGenerator.vue';
import ShadowGenerator from './ShadowGenerator.vue';
import ClampGenerator from './ClampGenerator.vue';
import GlassGenerator from './GlassGenerator.vue';
import UnitConverter from './UnitConverter.vue';

type CssTab = 'contrast' | 'gradient' | 'shadow' | 'clamp' | 'glass' | 'units';

interface TabDef {
  id: CssTab;
  label: string;
  path: string;
}

const TABS: TabDef[] = [
  { id: 'contrast', label: 'Contraste', path: '/css' },
  { id: 'gradient', label: 'Gradiente', path: '/css/gradient' },
  { id: 'shadow', label: 'Sombras', path: '/css/shadow' },
  { id: 'clamp', label: 'Clamp()', path: '/css/clamp' },
  { id: 'glass', label: 'Glass', path: '/css/glass' },
  { id: 'units', label: 'Unidades', path: '/css/units' },
];

const route = useRoute();
const router = useRouter();

const activeTab = computed<CssTab>(() => {
  const match = TABS.find((t) => t.path === route.path);
  return match?.id ?? 'contrast';
});

function switchTab(path: string): void {
  void router.replace(path);
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">CSS</h1>
      <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
        Geradores visuais de CSS e Tailwind com prévia ao vivo e salvamento automático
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

    <ContrastChecker v-if="activeTab === 'contrast'" />
    <GradientGenerator v-else-if="activeTab === 'gradient'" />
    <ShadowGenerator v-else-if="activeTab === 'shadow'" />
    <ClampGenerator v-else-if="activeTab === 'clamp'" />
    <GlassGenerator v-else-if="activeTab === 'glass'" />
    <UnitConverter v-else />
  </div>
</template>

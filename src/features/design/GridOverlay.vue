<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { Grid3x3, RotateCcw } from 'lucide-vue-next';
import {
  applyGridOverlay,
  DEFAULT_GRID_CONFIG,
  getGridOverlayStatus,
  removeGridOverlay,
  type GridOverlayConfig,
} from './gridOverlay.service';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useTabStore } from '@/stores/tab';
import BaseButton from '@/components/ui/BaseButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';

const tabStore = useTabStore();

const active = ref(false);
const hydrated = ref(false);
const config = ref<GridOverlayConfig>({ ...DEFAULT_GRID_CONFIG });

const COLUMN_PRESETS = [4, 8, 12, 16] as const;
const WIDTH_PRESETS = [
  { label: '1140px', value: 1140 },
  { label: '1280px', value: 1280 },
  { label: '1440px', value: 1440 },
  { label: '100%', value: 0 },
] as const;
const COLOR_PRESETS = ['#FF3B5C', '#525BFF', '#10B981', '#F59E0B', '#38BDF8'] as const;

async function syncStatus(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) {
    active.value = false;
    return;
  }
  active.value = await getGridOverlayStatus(tabStore.context.tabId);
}

async function toggleGrid(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) return;
  if (active.value) {
    await removeGridOverlay(tabStore.context.tabId);
    active.value = false;
  } else {
    active.value = await applyGridOverlay(tabStore.context.tabId, config.value);
  }
}

async function resetConfig(): Promise<void> {
  hydrated.value = false;
  config.value = { ...DEFAULT_GRID_CONFIG };
  try {
    await setStorageValue('gridOverlayState', null);
  } catch {
    // Ignore storage error
  }
  if (active.value && tabStore.context.tabId !== null) {
    await applyGridOverlay(tabStore.context.tabId, config.value);
  }
  await nextTick();
  hydrated.value = true;
}

onMounted(async () => {
  try {
    const saved = await getStorageValue('gridOverlayState');
    if (saved) {
      config.value = { ...DEFAULT_GRID_CONFIG, ...saved };
    }
  } catch {
    // Ignore
  } finally {
    hydrated.value = true;
  }
  await syncStatus();
});

watch(
  config,
  () => {
    if (!hydrated.value) return;
    void setStorageValue('gridOverlayState', { ...config.value });
    if (active.value && tabStore.context.tabId !== null) {
      void applyGridOverlay(tabStore.context.tabId, config.value);
    }
  },
  { deep: true },
);

watch(
  () => [tabStore.context.tabId, tabStore.context.url],
  () => {
    void syncStatus();
  },
);
</script>

<template>
  <div v-if="!tabStore.context.isHttp" class="draft-frame">
    <EmptyState
      title="Página sem conteúdo web"
      description="Abra um site HTTP/HTTPS para projetar a grade de colunas sobre a página."
    >
      <template #icon>
        <Grid3x3 class="h-6 w-6" />
      </template>
    </EmptyState>
  </div>

  <div v-else class="draft-frame">
    <!-- Barra principal de ativação -->
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
      <div class="flex items-center gap-3">
        <span
          class="h-2.5 w-2.5 shrink-0"
          :class="active ? 'bg-[var(--ok)]' : 'bg-[var(--fg-3)]'"
        />
        <div>
          <div class="text-sm font-semibold text-[var(--fg-0)]">
            Sobreposição de Grid {{ active ? 'ativa' : 'inativa' }}
          </div>
          <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">
            {{ config.columns }} colunas · {{ config.maxWidth > 0 ? `${config.maxWidth}px` : '100%' }} · gutter {{ config.gutter }}px
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <BaseButton size="sm" variant="ghost" @click="resetConfig">
          <RotateCcw class="h-3.5 w-3.5" />
          Reiniciar
        </BaseButton>
        <BaseButton size="sm" :variant="active ? 'danger' : 'primary'" @click="toggleGrid">
          <Grid3x3 class="h-3.5 w-3.5" />
          {{ active ? 'Remover grid' : 'Ativar na página' }}
        </BaseButton>
      </div>
    </div>

    <!-- Configurações em linhas -->
    <div class="grid grid-cols-2 divide-x divide-[var(--line)] border-b border-[var(--line)]">
      <div class="space-y-3 p-4">
        <div>
          <span class="font-mono-lex mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
            Colunas
          </span>
          <div class="flex items-center border border-[var(--line)]">
            <button
              v-for="col in COLUMN_PRESETS"
              :key="col"
              type="button"
              class="font-mono-lex flex-1 py-1.5 text-xs transition-colors cursor-pointer"
              :class="
                config.columns === col
                  ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                  : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
              "
              @click="config.columns = col"
            >
              {{ col }}
            </button>
          </div>
        </div>

        <div>
          <span class="font-mono-lex mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
            Container máximo
          </span>
          <div class="flex items-center border border-[var(--line)]">
            <button
              v-for="w in WIDTH_PRESETS"
              :key="w.label"
              type="button"
              class="font-mono-lex flex-1 py-1.5 text-[11px] transition-colors cursor-pointer"
              :class="
                config.maxWidth === w.value
                  ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                  : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
              "
              @click="config.maxWidth = w.value"
            >
              {{ w.label }}
            </button>
          </div>
        </div>
      </div>

      <div class="space-y-3 p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
            Gutter
          </span>
          <input
            v-model.number="config.gutter"
            type="range"
            min="0"
            max="48"
            step="4"
            class="w-32 accent-[var(--lex-500)]"
          />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">
            {{ config.gutter }}px
          </span>
        </div>

        <div class="flex items-center justify-between gap-3">
          <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
            Margem
          </span>
          <input
            v-model.number="config.margin"
            type="range"
            min="0"
            max="64"
            step="4"
            class="w-32 accent-[var(--lex-500)]"
          />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">
            {{ config.margin }}px
          </span>
        </div>

        <div class="flex items-center justify-between gap-3">
          <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
            Opacidade
          </span>
          <input
            v-model.number="config.opacity"
            type="range"
            min="4"
            max="35"
            class="w-32 accent-[var(--lex-500)]"
          />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">
            {{ config.opacity }}%
          </span>
        </div>
      </div>
    </div>

    <!-- Cor da grade + Baseline -->
    <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div class="flex items-center gap-2">
        <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Cor
        </span>
        <button
          v-for="c in COLOR_PRESETS"
          :key="c"
          type="button"
          :title="c"
          class="h-5 w-5 border transition-transform hover:scale-110 cursor-pointer"
          :class="config.color === c ? 'border-white scale-110' : 'border-[var(--line-strong)]'"
          :style="{ backgroundColor: c }"
          @click="config.color = c"
        />
      </div>

      <div class="flex items-center gap-2">
        <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Baseline
        </span>
        <div class="flex items-center border border-[var(--line)]">
          <button
            v-for="b in [
              { label: 'Off', value: 0 },
              { label: '8px', value: 8 },
              { label: '16px', value: 16 },
            ]"
            :key="b.label"
            type="button"
            class="font-mono-lex px-2.5 py-1 text-[11px] transition-colors cursor-pointer"
            :class="
              config.baseline === b.value
                ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
            "
            @click="config.baseline = b.value"
          >
            {{ b.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

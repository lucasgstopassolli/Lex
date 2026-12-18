<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Check, Copy, RotateCcw } from 'lucide-vue-next';
import {
  buildClampCss,
  DEFAULT_CLAMP_CONFIG,
  evaluateClampAtViewport,
  type ClampConfig,
} from './lib/clamp';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useUiStore } from '@/stores/ui';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';

const ui = useUiStore();

const config = ref<ClampConfig>({ ...DEFAULT_CLAMP_CONFIG });
const simulatedViewport = ref(1024);
const copied = ref(false);
const hydrated = ref(false);

const PRESETS = [
  { label: 'Hero H1', minSize: 28, maxSize: 64 },
  { label: 'Título H2', minSize: 20, maxSize: 40 },
  { label: 'Corpo', minSize: 14, maxSize: 18 },
  { label: 'Seção', minSize: 32, maxSize: 96 },
] as const;

const clampOutput = computed(() => buildClampCss(config.value));
const currentPx = computed(() => evaluateClampAtViewport(config.value, simulatedViewport.value));

function applyPreset(minSize: number, maxSize: number): void {
  config.value.minSize = minSize;
  config.value.maxSize = maxSize;
}

async function resetClamp(): Promise<void> {
  hydrated.value = false;
  config.value = { ...DEFAULT_CLAMP_CONFIG };
  simulatedViewport.value = 1024;
  try {
    await setStorageValue('clampState', null);
  } catch {
    // Ignore
  }
  await nextTick();
  hydrated.value = true;
}

async function copyOutput(): Promise<void> {
  try {
    await navigator.clipboard.writeText(clampOutput.value);
    copied.value = true;
    ui.notify('copyContent');
    setTimeout(() => {
      copied.value = false;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

onMounted(async () => {
  try {
    const saved = await getStorageValue('clampState');
    if (saved) {
      config.value = { ...DEFAULT_CLAMP_CONFIG, ...saved };
    }
  } catch {
    // Ignore
  } finally {
    hydrated.value = true;
  }
});

watch(
  config,
  () => {
    if (!hydrated.value) return;
    void setStorageValue('clampState', { ...config.value });
  },
  { deep: true },
);
</script>

<template>
  <div class="draft-frame">
    <!-- Presets + Unidade + Reiniciar -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2.5">
      <div class="flex items-center gap-1">
        <button
          v-for="p in PRESETS"
          :key="p.label"
          type="button"
          class="border border-[var(--line)] px-2 py-1 text-[11px] text-[var(--fg-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
          @click="applyPreset(p.minSize, p.maxSize)"
        >
          {{ p.label }}
        </button>
      </div>

      <div class="flex items-center gap-2">
        <div class="flex items-center border border-[var(--line)]">
          <button
            type="button"
            class="font-mono-lex px-2 py-1 text-[11px] cursor-pointer"
            :class="config.unit === 'rem' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
            @click="config.unit = 'rem'"
          >
            rem
          </button>
          <button
            type="button"
            class="font-mono-lex border-l border-[var(--line)] px-2 py-1 text-[11px] cursor-pointer"
            :class="config.unit === 'px' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
            @click="config.unit = 'px'"
          >
            px
          </button>
        </div>

        <button
          type="button"
          title="Reiniciar clamp()"
          class="flex h-7 items-center gap-1 px-2 text-[11px] text-[var(--fg-2)] hover:text-[var(--fg-0)] cursor-pointer"
          @click="resetClamp"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reiniciar
        </button>
      </div>
    </div>

    <!-- Entradas numéricas -->
    <div class="grid grid-cols-4 divide-x divide-[var(--line)] border-b border-[var(--line)]">
      <label class="block px-3.5 py-3">
        <span class="font-mono-lex block text-[10px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Tamanho mín (px)
        </span>
        <input
          v-model.number="config.minSize"
          type="number"
          min="1"
          max="240"
          class="font-mono-lex mt-1 w-full bg-transparent text-base font-semibold text-[var(--fg-0)] outline-none"
        />
      </label>

      <label class="block px-3.5 py-3">
        <span class="font-mono-lex block text-[10px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Tamanho máx (px)
        </span>
        <input
          v-model.number="config.maxSize"
          type="number"
          min="1"
          max="320"
          class="font-mono-lex mt-1 w-full bg-transparent text-base font-semibold text-[var(--fg-0)] outline-none"
        />
      </label>

      <label class="block px-3.5 py-3">
        <span class="font-mono-lex block text-[10px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Viewport mín (px)
        </span>
        <input
          v-model.number="config.minViewport"
          type="number"
          min="200"
          max="2000"
          class="font-mono-lex mt-1 w-full bg-transparent text-base font-semibold text-[var(--fg-0)] outline-none"
        />
      </label>

      <label class="block px-3.5 py-3">
        <span class="font-mono-lex block text-[10px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Viewport máx (px)
        </span>
        <input
          v-model.number="config.maxViewport"
          type="number"
          min="320"
          max="3840"
          class="font-mono-lex mt-1 w-full bg-transparent text-base font-semibold text-[var(--fg-0)] outline-none"
        />
      </label>
    </div>

    <!-- Simulador interativo de viewport -->
    <div class="border-b border-[var(--line)] px-4 py-3.5">
      <div class="mb-2 flex items-center justify-between gap-3">
        <span class="font-mono-lex text-[11px] uppercase tracking-[0.08em] text-[var(--fg-3)]">
          Simular viewport: <strong class="text-[var(--fg-0)]">{{ simulatedViewport }}px</strong>
        </span>
        <span class="font-mono-lex text-xs font-semibold text-[var(--lex-400)]">
          Resultado: {{ currentPx }}px
        </span>
      </div>

      <input
        v-model.number="simulatedViewport"
        type="range"
        min="320"
        max="1920"
        aria-label="Largura simulada do viewport"
        class="w-full accent-[var(--lex-500)]"
      />

      <div class="mt-3 flex min-h-[60px] items-center overflow-hidden border border-[var(--line-subtle)] bg-[#05070D] px-4 py-2">
        <span
          class="truncate font-semibold leading-tight text-[var(--fg-0)] transition-all"
          :style="{ fontSize: `${Math.min(currentPx, 52)}px` }"
        >
          Tipografia fluida em {{ currentPx }}px
        </span>
      </div>
    </div>

    <!-- Saída CSS -->
    <div class="flex items-center gap-2.5 px-4 py-3">
      <BaseInput :model-value="clampOutput" aria-label="Fórmula clamp CSS" mono readonly class="flex-1" />
      <BaseButton size="md" @click="copyOutput">
        <Check v-if="copied" class="h-4 w-4" />
        <Copy v-else class="h-4 w-4" />
        {{ copied ? 'Copiado' : 'Copiar' }}
      </BaseButton>
    </div>
  </div>
</template>

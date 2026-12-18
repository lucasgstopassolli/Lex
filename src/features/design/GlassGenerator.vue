<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Check, Copy, RotateCcw } from 'lucide-vue-next';
import {
  buildGlassStyles,
  DEFAULT_GLASS_CONFIG,
  GLASS_PRESETS,
  type GlassConfig,
  type GlassPreset,
} from './lib/glass';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useUiStore } from '@/stores/ui';
import BaseButton from '@/components/ui/BaseButton.vue';

const ui = useUiStore();

const config = ref<GlassConfig>({ ...DEFAULT_GLASS_CONFIG });
const exportFormat = ref<'css' | 'tailwind'>('css');
const copied = ref(false);
const hydrated = ref(false);

const glass = computed(() => buildGlassStyles(config.value));
const output = computed(() =>
  exportFormat.value === 'css' ? glass.value.cssBlock : glass.value.tailwindClasses,
);

function applyPreset(preset: GlassPreset): void {
  config.value = { ...preset.config };
}

async function resetGlass(): Promise<void> {
  hydrated.value = false;
  config.value = { ...DEFAULT_GLASS_CONFIG };
  exportFormat.value = 'css';
  try {
    await setStorageValue('glassState', null);
  } catch {
    // Ignore
  }
  await nextTick();
  hydrated.value = true;
}

async function copyOutput(): Promise<void> {
  try {
    await navigator.clipboard.writeText(output.value);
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
    const saved = await getStorageValue('glassState');
    if (saved) {
      config.value = { ...DEFAULT_GLASS_CONFIG, ...saved };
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
    void setStorageValue('glassState', { ...config.value });
  },
  { deep: true },
);
</script>

<template>
  <div class="draft-frame">
    <!-- Preview colorido com vidro por cima -->
    <div
      class="relative flex h-36 items-center justify-center overflow-hidden border-b border-[var(--line)]"
      style="
        background:
          radial-gradient(circle at 20% 25%, #525bff 0%, transparent 48%),
          radial-gradient(circle at 80% 75%, #ff5c36 0%, transparent 45%),
          radial-gradient(circle at 55% 20%, #10b981 0%, transparent 42%),
          #090c18;
      "
    >
      <div
        class="px-6 py-4 text-center text-white"
        :style="{
          background: glass.background,
          backdropFilter: glass.backdropFilter,
          WebkitBackdropFilter: glass.backdropFilter,
          border: glass.border,
        }"
      >
        <div class="text-sm font-bold tracking-tight">Glassmorphism</div>
        <div class="font-mono-lex mt-0.5 text-[11px] opacity-80">
          blur({{ config.blur }}px) · alfa {{ config.opacity }}%
        </div>
      </div>

      <div class="absolute right-2.5 top-2.5 flex items-center border border-[var(--line-strong)] bg-[#070911]/85">
        <button
          v-for="preset in GLASS_PRESETS"
          :key="preset.id"
          type="button"
          class="border-r border-[var(--line)] px-2 py-1 text-[11px] text-[var(--fg-2)] hover:bg-white/10 hover:text-[var(--fg-0)] cursor-pointer"
          @click="applyPreset(preset)"
        >
          {{ preset.name }}
        </button>
        <button
          type="button"
          title="Reiniciar Glassmorphism"
          class="flex h-7 items-center gap-1 px-2 text-[11px] text-[var(--fg-2)] hover:bg-white/10 hover:text-[var(--fg-0)] cursor-pointer"
          @click="resetGlass"
        >
          <RotateCcw class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <!-- Sliders -->
    <div class="grid grid-cols-2 divide-x divide-[var(--line)] border-b border-[var(--line)]">
      <div class="space-y-2.5 p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-16 text-[11px] uppercase text-[var(--fg-3)]">Desfoque</span>
          <input v-model.number="config.blur" type="range" min="0" max="40" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ config.blur }}px</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-16 text-[11px] uppercase text-[var(--fg-3)]">Opacidade</span>
          <input v-model.number="config.opacity" type="range" min="0" max="80" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ config.opacity }}%</span>
        </div>
      </div>

      <div class="space-y-2.5 p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-16 text-[11px] uppercase text-[var(--fg-3)]">Saturação</span>
          <input v-model.number="config.saturation" type="range" min="100" max="220" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ config.saturation }}%</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-16 text-[11px] uppercase text-[var(--fg-3)]">Borda</span>
          <input v-model.number="config.borderOpacity" type="range" min="0" max="60" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ config.borderOpacity }}%</span>
        </div>
      </div>
    </div>

    <!-- Cor base + Saída -->
    <div class="space-y-2.5 px-4 py-3">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="font-mono-lex text-[11px] uppercase text-[var(--fg-3)]">Cor base</span>
          <label
            class="relative block h-6 w-6 cursor-pointer border border-[var(--line-strong)]"
            :style="{ backgroundColor: config.tintColor }"
          >
            <input v-model="config.tintColor" type="color" class="sr-only" />
          </label>
          <span class="font-mono-lex text-xs text-[var(--fg-1)]">
            {{ config.tintColor.toUpperCase() }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <div class="flex items-center border border-[var(--line)]">
            <button
              type="button"
              class="font-mono-lex px-2 py-1 text-[11px] cursor-pointer"
              :class="exportFormat === 'css' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
              @click="exportFormat = 'css'"
            >
              CSS
            </button>
            <button
              type="button"
              class="font-mono-lex border-l border-[var(--line)] px-2 py-1 text-[11px] cursor-pointer"
              :class="exportFormat === 'tailwind' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
              @click="exportFormat = 'tailwind'"
            >
              Tailwind
            </button>
          </div>

          <BaseButton size="sm" @click="copyOutput">
            <Check v-if="copied" class="h-3.5 w-3.5" />
            <Copy v-else class="h-3.5 w-3.5" />
            {{ copied ? 'Copiado' : 'Copiar' }}
          </BaseButton>
        </div>
      </div>

      <pre class="font-mono-lex overflow-x-auto border border-[var(--line)] bg-[#05070D] p-2.5 text-[11px] leading-relaxed text-[var(--fg-1)]">{{ output }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Check, Copy, Plus, RotateCcw, Sun, Moon, Trash2 } from 'lucide-vue-next';
import {
  buildShadowTailwind,
  buildShadowValue,
  SHADOW_PRESETS,
  type ShadowLayer,
  type ShadowPreset,
} from './lib/shadow';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useUiStore } from '@/stores/ui';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';

const ui = useUiStore();

const MAX_LAYERS = 5;
let seq = 10;
const nextId = () => {
  seq += 1;
  return `sh-${seq}`;
};

function defaultLayers(): ShadowLayer[] {
  return [
    { id: 'sh-1', x: 0, y: 4, blur: 10, spread: -2, color: '#000000', opacity: 22, inset: false },
    { id: 'sh-2', x: 0, y: 18, blur: 36, spread: -6, color: '#000000', opacity: 34, inset: false },
  ];
}

const layers = ref<ShadowLayer[]>(defaultLayers());
const activeLayerId = ref('sh-1');
const lightSurface = ref(true);
const exportFormat = ref<'css' | 'tailwind'>('css');
const copied = ref(false);
const hydrated = ref(false);

const activeLayer = computed(
  () => layers.value.find((l) => l.id === activeLayerId.value) ?? layers.value[0] ?? null,
);

const shadowValue = computed(() => buildShadowValue(layers.value));
const exportOutput = computed(() =>
  exportFormat.value === 'css'
    ? `box-shadow: ${shadowValue.value};`
    : buildShadowTailwind(shadowValue.value),
);

function applyPreset(preset: ShadowPreset): void {
  const next = preset.layers.map((l) => ({ ...l, id: nextId() }));
  layers.value = next;
  activeLayerId.value = next[0]?.id ?? '';
}

function addLayer(): void {
  if (layers.value.length >= MAX_LAYERS) return;
  const item: ShadowLayer = {
    id: nextId(),
    x: 0,
    y: 12,
    blur: 24,
    spread: 0,
    color: '#000000',
    opacity: 20,
    inset: false,
  };
  layers.value = [...layers.value, item];
  activeLayerId.value = item.id;
}

function removeLayer(id: string): void {
  if (layers.value.length <= 1) return;
  layers.value = layers.value.filter((l) => l.id !== id);
  if (activeLayerId.value === id) {
    activeLayerId.value = layers.value[0]?.id ?? '';
  }
}

async function resetShadow(): Promise<void> {
  hydrated.value = false;
  const defaults = defaultLayers();
  layers.value = defaults;
  activeLayerId.value = defaults[0]?.id ?? '';
  lightSurface.value = true;
  exportFormat.value = 'css';
  try {
    await setStorageValue('shadowState', null);
  } catch {
    // Ignore
  }
  await nextTick();
  hydrated.value = true;
}

async function copyOutput(): Promise<void> {
  try {
    await navigator.clipboard.writeText(exportOutput.value);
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
    const saved = await getStorageValue('shadowState');
    if (saved && Array.isArray(saved.layers) && saved.layers.length > 0) {
      layers.value = saved.layers.map((l) => ({ ...l }));
      activeLayerId.value = saved.layers[0]?.id ?? '';
      lightSurface.value = saved.lightSurface;
      exportFormat.value = saved.exportFormat;
    }
  } catch {
    // Ignore
  } finally {
    hydrated.value = true;
  }
});

watch(
  [layers, lightSurface, exportFormat],
  () => {
    if (!hydrated.value) return;
    void setStorageValue('shadowState', {
      layers: layers.value.map((l) => ({ ...l })),
      lightSurface: lightSurface.value,
      exportFormat: exportFormat.value,
    });
  },
  { deep: true },
);
</script>

<template>
  <div class="draft-frame">
    <!-- Preview de superfície -->
    <div
      class="relative flex h-32 items-center justify-center border-b border-[var(--line)] transition-colors"
      :class="lightSurface ? 'bg-[#F1F5F9]' : 'bg-[#090C16]'"
    >
      <div
        class="flex h-16 w-44 items-center justify-center border text-xs font-semibold transition-shadow"
        :class="
          lightSurface
            ? 'border-black/10 bg-white text-[#0F172A]'
            : 'border-white/10 bg-[#121728] text-[#F4F6FF]'
        "
        :style="{ boxShadow: shadowValue }"
      >
        Box-Shadow
      </div>

      <div class="absolute right-2.5 top-2.5 flex items-center border border-[var(--line-strong)] bg-[#070911]/85">
        <button
          type="button"
          title="Alternar fundo claro/escuro"
          class="flex h-7 items-center gap-1.5 border-r border-[var(--line)] px-2.5 text-[11px] text-[var(--fg-1)] hover:bg-white/10 cursor-pointer"
          @click="lightSurface = !lightSurface"
        >
          <Moon v-if="lightSurface" class="h-3.5 w-3.5" />
          <Sun v-else class="h-3.5 w-3.5" />
          {{ lightSurface ? 'Escuro' : 'Claro' }}
        </button>
        <button
          type="button"
          title="Reiniciar sombras"
          class="flex h-7 items-center gap-1.5 px-2.5 text-[11px] text-[var(--fg-2)] hover:bg-white/10 hover:text-[var(--fg-0)] cursor-pointer"
          @click="resetShadow"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reiniciar
        </button>
      </div>
    </div>

    <!-- Presets + Camadas -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2">
      <div class="flex items-center gap-1">
        <button
          v-for="(layer, idx) in layers"
          :key="layer.id"
          type="button"
          class="font-mono-lex flex h-7 items-center gap-1.5 border px-2 text-[11px] transition-colors cursor-pointer"
          :class="
            activeLayerId === layer.id
              ? 'border-[var(--lex-400)] bg-[var(--lex-500)]/15 text-[var(--fg-0)]'
              : 'border-[var(--line)] text-[var(--fg-2)] hover:text-[var(--fg-0)]'
          "
          @click="activeLayerId = layer.id"
        >
          <span>C{{ idx + 1 }}</span>
          <Trash2
            v-if="layers.length > 1"
            class="h-3 w-3 opacity-60 hover:text-[var(--err)] hover:opacity-100"
            @click.stop="removeLayer(layer.id)"
          />
        </button>
        <button
          type="button"
          :disabled="layers.length >= MAX_LAYERS"
          class="flex h-7 items-center gap-1 px-2 text-xs text-[var(--lex-400)] hover:opacity-85 disabled:opacity-35 cursor-pointer"
          @click="addLayer"
        >
          <Plus class="h-3.5 w-3.5" />
          Camada
        </button>
      </div>

      <div class="flex items-center gap-1">
        <button
          v-for="preset in SHADOW_PRESETS"
          :key="preset.id"
          type="button"
          class="border border-[var(--line)] px-2 py-1 text-[11px] text-[var(--fg-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
          @click="applyPreset(preset)"
        >
          {{ preset.name }}
        </button>
      </div>
    </div>

    <!-- Controles da camada ativa -->
    <div v-if="activeLayer" class="grid grid-cols-2 divide-x divide-[var(--line)]">
      <div class="space-y-2.5 p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-14 text-[11px] uppercase text-[var(--fg-3)]">Eixo X</span>
          <input v-model.number="activeLayer.x" type="range" min="-50" max="50" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ activeLayer.x }}px</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-14 text-[11px] uppercase text-[var(--fg-3)]">Eixo Y</span>
          <input v-model.number="activeLayer.y" type="range" min="-50" max="50" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ activeLayer.y }}px</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-14 text-[11px] uppercase text-[var(--fg-3)]">Blur</span>
          <input v-model.number="activeLayer.blur" type="range" min="0" max="80" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ activeLayer.blur }}px</span>
        </div>
      </div>

      <div class="space-y-2.5 p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-14 text-[11px] uppercase text-[var(--fg-3)]">Spread</span>
          <input v-model.number="activeLayer.spread" type="range" min="-30" max="40" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ activeLayer.spread }}px</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-lex w-14 text-[11px] uppercase text-[var(--fg-3)]">Alfa</span>
          <input v-model.number="activeLayer.opacity" type="range" min="0" max="100" class="flex-1 accent-[var(--lex-500)]" />
          <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ activeLayer.opacity }}%</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <label
              class="relative block h-6 w-6 cursor-pointer border border-[var(--line-strong)]"
              :style="{ backgroundColor: activeLayer.color }"
            >
              <input v-model="activeLayer.color" type="color" class="sr-only" />
            </label>
            <span class="font-mono-lex text-xs text-[var(--fg-1)]">
              {{ activeLayer.color.toUpperCase() }}
            </span>
          </div>

          <label class="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--fg-2)]">
            <input v-model="activeLayer.inset" type="checkbox" class="accent-[var(--lex-500)]" />
            Inset
          </label>
        </div>
      </div>
    </div>

    <!-- Barra de exportação -->
    <div class="flex items-center gap-2.5 border-t border-[var(--line)] px-4 py-3">
      <div class="flex shrink-0 items-center border border-[var(--line)]">
        <button
          type="button"
          class="font-mono-lex px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
          :class="exportFormat === 'css' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
          @click="exportFormat = 'css'"
        >
          CSS
        </button>
        <button
          type="button"
          class="font-mono-lex border-l border-[var(--line)] px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
          :class="exportFormat === 'tailwind' ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]' : 'text-[var(--fg-2)]'"
          @click="exportFormat = 'tailwind'"
        >
          Tailwind
        </button>
      </div>

      <BaseInput :model-value="exportOutput" aria-label="Código box-shadow" mono readonly class="flex-1" />

      <BaseButton size="md" @click="copyOutput">
        <Check v-if="copied" class="h-4 w-4" />
        <Copy v-else class="h-4 w-4" />
        {{ copied ? 'Copiado' : 'Copiar' }}
      </BaseButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Plus,
  Repeat,
  RotateCcw,
  Shuffle,
  Trash2,
} from 'lucide-vue-next';
import {
  buildGradientCss,
  buildGradientTailwind,
  generateHarmoniousGradient,
  GRADIENT_PRESETS,
  type GradientPosition,
  type GradientPreset,
  type GradientStop,
  type GradientType,
  type RadialShape,
} from './lib/gradient';
import { hexToRgb, rgbToHex } from './lib/color';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useUiStore } from '@/stores/ui';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';

const ui = useUiStore();

const MAX_STOPS = 6;
let stopSeq = 10;

function nextId(): string {
  stopSeq += 1;
  return `stop-${stopSeq}`;
}

function createDefaultStops(): GradientStop[] {
  return [
    { id: 'stop-1', color: '#525BFF', position: 0, opacity: 100 },
    { id: 'stop-2', color: '#292F99', position: 55, opacity: 100 },
    { id: 'stop-3', color: '#0B0E24', position: 100, opacity: 100 },
  ];
}

const type = ref<GradientType>('linear');
const angle = ref(135);
const radialShape = ref<RadialShape>('circle');
const position = ref<GradientPosition>('center');
const repeating = ref(false);
const exportFormat = ref<'css' | 'tailwind'>('css');
const copied = ref(false);
const hydrated = ref(false);

const stops = ref<GradientStop[]>(createDefaultStops());

const activeStopId = ref<string>('stop-1');
const trackRef = ref<HTMLElement | null>(null);
const draggingStopId = ref<string | null>(null);

const QUICK_ANGLES = [0, 45, 90, 135, 180, 270] as const;

const POSITION_OPTIONS: Array<{ value: GradientPosition; label: string }> = [
  { value: 'center', label: 'Centro' },
  { value: 'top', label: 'Topo' },
  { value: 'bottom', label: 'Base' },
  { value: 'left', label: 'Esquerda' },
  { value: 'right', label: 'Direita' },
  { value: 'top left', label: 'Topo Esq.' },
  { value: 'top right', label: 'Topo Dir.' },
  { value: 'bottom left', label: 'Base Esq.' },
  { value: 'bottom right', label: 'Base Dir.' },
];

const cssValue = computed(() =>
  buildGradientCss({
    type: type.value,
    angle: angle.value,
    radialShape: radialShape.value,
    position: position.value,
    repeating: repeating.value,
    stops: stops.value,
  }),
);

const exportOutput = computed(() =>
  exportFormat.value === 'css'
    ? `background: ${cssValue.value};`
    : buildGradientTailwind(cssValue.value),
);

function getPresetCss(preset: GradientPreset): string {
  return buildGradientCss({
    type: preset.type,
    angle: preset.angle,
    stops: preset.stops.map((s, idx) => ({
      id: `p-${idx}`,
      color: s.color,
      position: s.position,
      opacity: s.opacity ?? 100,
    })),
  });
}

function applyPreset(preset: GradientPreset): void {
  type.value = preset.type;
  angle.value = preset.angle;
  position.value = 'center';
  repeating.value = false;
  const nextStops = preset.stops.map((s) => ({
    id: nextId(),
    color: s.color.toUpperCase(),
    position: s.position,
    opacity: s.opacity ?? 100,
  }));
  stops.value = nextStops;
  activeStopId.value = nextStops[0]?.id ?? '';
}

function randomize(): void {
  const generated = generateHarmoniousGradient();
  angle.value = generated.angle;
  const nextStops = generated.stops.map((s) => ({
    id: nextId(),
    color: s.color,
    position: s.position,
    opacity: s.opacity,
  }));
  stops.value = nextStops;
  activeStopId.value = nextStops[0]?.id ?? '';
}

function reverseStops(): void {
  stops.value = stops.value
    .map((s) => ({ ...s, position: 100 - s.position }))
    .sort((a, b) => a.position - b.position);
}

function addStop(atPosition?: number): void {
  if (stops.value.length >= MAX_STOPS) return;
  const sorted = [...stops.value].sort((a, b) => a.position - b.position);

  let pos = atPosition;
  if (pos === undefined) {
    // Place in the largest gap between existing stops
    let bestGap = -1;
    let bestMid = 50;
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (!a || !b) continue;
      const gap = b.position - a.position;
      if (gap > bestGap) {
        bestGap = gap;
        bestMid = Math.round((a.position + b.position) / 2);
      }
    }
    pos = bestMid;
  }

  const clampedPos = Math.max(0, Math.min(100, Math.round(pos)));
  const activeStop = stops.value.find((s) => s.id === activeStopId.value) ?? sorted[0];
  const newStop: GradientStop = {
    id: nextId(),
    color: activeStop?.color ?? '#8B5CF6',
    position: clampedPos,
    opacity: 100,
  };
  stops.value = [...stops.value, newStop].sort((a, b) => a.position - b.position);
  activeStopId.value = newStop.id;
}

function removeStop(id: string): void {
  if (stops.value.length <= 2) return;
  stops.value = stops.value.filter((s) => s.id !== id);
  if (activeStopId.value === id) {
    activeStopId.value = stops.value[0]?.id ?? '';
  }
}

function updateStopColor(id: string, raw: string): void {
  const rgb = hexToRgb(raw);
  if (!rgb) return;
  const normalized = rgbToHex(rgb);
  stops.value = stops.value.map((s) => (s.id === id ? { ...s, color: normalized } : s));
}

function updateStopPosition(id: string, pos: number): void {
  const clamped = Math.max(0, Math.min(100, Math.round(Number.isNaN(pos) ? 0 : pos)));
  stops.value = stops.value.map((s) => (s.id === id ? { ...s, position: clamped } : s));
}

function updateStopOpacity(id: string, opacity: number): void {
  const clamped = Math.max(0, Math.min(100, Math.round(Number.isNaN(opacity) ? 100 : opacity)));
  stops.value = stops.value.map((s) => (s.id === id ? { ...s, opacity: clamped } : s));
}

function onTrackClick(event: MouseEvent): void {
  if (!trackRef.value || stops.value.length >= MAX_STOPS) return;
  if ((event.target as HTMLElement).dataset.stopHandle === 'true') return;
  const rect = trackRef.value.getBoundingClientRect();
  if (rect.width <= 0) return;
  const pct = ((event.clientX - rect.left) / rect.width) * 100;
  addStop(pct);
}

function onPointerMove(event: PointerEvent): void {
  if (!draggingStopId.value || !trackRef.value) return;
  const rect = trackRef.value.getBoundingClientRect();
  if (rect.width <= 0) return;
  const pct = ((event.clientX - rect.left) / rect.width) * 100;
  updateStopPosition(draggingStopId.value, pct);
}

function stopDragging(): void {
  draggingStopId.value = null;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', stopDragging);
}

function startDragging(id: string, event: PointerEvent): void {
  event.stopPropagation();
  activeStopId.value = id;
  draggingStopId.value = id;
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', stopDragging);
}

onMounted(async () => {
  try {
    const saved = await getStorageValue('gradientState');
    if (saved && Array.isArray(saved.stops) && saved.stops.length >= 2) {
      type.value = saved.type;
      angle.value = saved.angle;
      radialShape.value = saved.radialShape;
      position.value = saved.position;
      repeating.value = saved.repeating;
      exportFormat.value = saved.exportFormat;
      stops.value = saved.stops.map((s) => ({ ...s }));
      activeStopId.value = saved.stops[0]?.id ?? '';
    }
  } catch {
    // Fallback to defaults if storage is unavailable
  } finally {
    hydrated.value = true;
  }
});

watch(
  [type, angle, radialShape, position, repeating, exportFormat, stops],
  () => {
    if (!hydrated.value) return;
    void setStorageValue('gradientState', {
      type: type.value,
      angle: angle.value,
      radialShape: radialShape.value,
      position: position.value,
      repeating: repeating.value,
      exportFormat: exportFormat.value,
      stops: stops.value.map((s) => ({ ...s })),
    });
  },
  { deep: true },
);

async function resetGradient(): Promise<void> {
  hydrated.value = false;
  type.value = 'linear';
  angle.value = 135;
  radialShape.value = 'circle';
  position.value = 'center';
  repeating.value = false;
  exportFormat.value = 'css';
  const defaults = createDefaultStops();
  stops.value = defaults;
  activeStopId.value = defaults[0]?.id ?? '';
  try {
    await setStorageValue('gradientState', null);
  } catch {
    // Ignore storage error
  }
  await nextTick();
  hydrated.value = true;
}

onBeforeUnmount(() => {
  stopDragging();
});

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
</script>

<template>
  <div class="draft-frame">
    <!-- Pré-visualização com fundo quadriculado (para transparência) + ações rápidas -->
    <div class="relative border-b border-[var(--line)]">
      <div
        class="h-28 w-full"
        style="
          background-image:
            linear-gradient(45deg, rgba(255, 255, 255, 0.06) 25%, transparent 25%),
            linear-gradient(-45deg, rgba(255, 255, 255, 0.06) 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, rgba(255, 255, 255, 0.06) 75%),
            linear-gradient(-45deg, transparent 75%, rgba(255, 255, 255, 0.06) 75%);
          background-size: 12px 12px;
          background-position: 0 0, 0 6px, 6px -6px, -6px 0;
        "
      >
        <div class="h-full w-full transition-all" :style="{ background: cssValue }" />
      </div>

      <!-- Ações flutuantes minimalistas no topo direito -->
      <div class="absolute right-2.5 top-2.5 flex items-center border border-[var(--line-strong)] bg-[#070911]/85 backdrop-blur-xs">
        <button
          type="button"
          title="Inverter direção das paradas"
          class="flex h-7 items-center gap-1.5 border-r border-[var(--line)] px-2.5 text-[11px] font-medium text-[var(--fg-1)] transition-colors hover:bg-white/10 cursor-pointer"
          @click="reverseStops"
        >
          <ArrowLeftRight class="h-3.5 w-3.5" />
          Inverter
        </button>
        <button
          type="button"
          title="Gerar gradiente harmonioso aleatório"
          class="flex h-7 items-center gap-1.5 border-r border-[var(--line)] px-2.5 text-[11px] font-medium text-[var(--fg-1)] transition-colors hover:bg-white/10 cursor-pointer"
          @click="randomize"
        >
          <Shuffle class="h-3.5 w-3.5" />
          Aleatório
        </button>
        <button
          type="button"
          title="Ativar modo repeating-gradient"
          class="flex h-7 items-center gap-1.5 border-r border-[var(--line)] px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          :class="
            repeating
              ? 'bg-[var(--lex-500)]/25 text-[var(--fg-0)]'
              : 'text-[var(--fg-2)] hover:bg-white/10 hover:text-[var(--fg-0)]'
          "
          @click="repeating = !repeating"
        >
          <Repeat class="h-3.5 w-3.5" />
          Repetir
        </button>
        <button
          type="button"
          title="Reiniciar gradiente para o padrão"
          class="flex h-7 items-center gap-1.5 px-2.5 text-[11px] font-medium text-[var(--fg-2)] transition-colors hover:bg-white/10 hover:text-[var(--fg-0)] cursor-pointer"
          @click="resetGradient"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          Reiniciar
        </button>
      </div>

      <!-- Barra interativa de paradas (clique para adicionar, arraste para mover) -->
      <div
        ref="trackRef"
        title="Clique na barra para adicionar uma parada ou arraste os marcadores"
        class="relative h-5 w-full cursor-crosshair border-t border-[var(--line)] bg-[#0B0E18]"
        @click="onTrackClick"
      >
        <div
          class="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 opacity-85"
          :style="{
            background: buildGradientCss({
              type: 'linear',
              angle: 90,
              stops,
            }),
          }"
        />
        <button
          v-for="stop in stops"
          :key="`handle-${stop.id}`"
          type="button"
          data-stop-handle="true"
          :title="`${stop.color} (${stop.position}%) — arraste para mover`"
          class="absolute top-1/2 h-4 w-3 -translate-x-1/2 -translate-y-1/2 border transition-transform cursor-ew-resize"
          :class="
            activeStopId === stop.id
              ? 'z-20 scale-115 border-white shadow-[0_0_0_1px_#070911]'
              : 'z-10 border-[var(--fg-2)] hover:border-white'
          "
          :style="{
            left: `${stop.position}%`,
            backgroundColor: stop.color,
          }"
          @pointerdown="startDragging(stop.id, $event)"
        />
      </div>
    </div>

    <!-- Controles de tipo, ângulo, forma e posição -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2.5">
      <SegmentedControl
        :model-value="type"
        :options="[
          { value: 'linear', label: 'Linear' },
          { value: 'radial', label: 'Radial' },
          { value: 'conic', label: 'Cônico' },
        ]"
        @update:model-value="type = $event as GradientType"
      />

      <!-- Controles de ângulo (Linear e Cônico) -->
      <div v-if="type !== 'radial'" class="flex items-center gap-2.5">
        <div class="hidden items-center gap-0.5 sm:flex">
          <button
            v-for="presetAngle in QUICK_ANGLES"
            :key="presetAngle"
            type="button"
            class="font-mono-lex px-1.5 py-1 text-[11px] transition-colors cursor-pointer"
            :class="
              angle === presetAngle
                ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
            "
            @click="angle = presetAngle"
          >
            {{ presetAngle }}°
          </button>
        </div>
        <input
          v-model.number="angle"
          type="range"
          min="0"
          max="360"
          aria-label="Ângulo do gradiente"
          class="w-24 accent-[var(--lex-500)]"
        />
        <span class="font-mono-lex w-10 text-right text-xs text-[var(--fg-0)]">{{ angle }}°</span>
      </div>

      <!-- Controles de forma e posição (Radial) -->
      <div v-if="type === 'radial'" class="flex items-center gap-2.5">
        <div class="flex items-center border border-[var(--line)]">
          <button
            type="button"
            class="px-2.5 py-1 text-xs transition-colors cursor-pointer"
            :class="
              radialShape === 'circle'
                ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
            "
            @click="radialShape = 'circle'"
          >
            Círculo
          </button>
          <button
            type="button"
            class="border-l border-[var(--line)] px-2.5 py-1 text-xs transition-colors cursor-pointer"
            :class="
              radialShape === 'ellipse'
                ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
            "
            @click="radialShape = 'ellipse'"
          >
            Elipse
          </button>
        </div>

        <select
          v-model="position"
          aria-label="Posição do gradiente"
          class="h-7 border border-[var(--line-strong)] bg-[var(--bg-1)] px-2 text-xs text-[var(--fg-0)] outline-none focus:border-[var(--lex-400)]"
        >
          <option v-for="opt in POSITION_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>
    </div>

    <!-- Cabeçalho de paradas + presets rápidos -->
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-4 py-2">
      <div class="flex items-center gap-3">
        <span class="font-mono-lex text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
          Paradas ({{ stops.length }}/{{ MAX_STOPS }})
        </span>
        <button
          type="button"
          :disabled="stops.length >= MAX_STOPS"
          class="flex items-center gap-1 text-xs font-medium text-[var(--lex-400)] transition-opacity hover:opacity-85 disabled:opacity-35 cursor-pointer"
          @click="addStop()"
        >
          <Plus class="h-3.5 w-3.5" />
          Adicionar
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <span class="font-mono-lex mr-1 text-[10px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
          Presets
        </span>
        <button
          v-for="preset in GRADIENT_PRESETS"
          :key="preset.id"
          type="button"
          :title="preset.name"
          class="h-5 w-5 border border-[var(--line-strong)] transition-transform hover:scale-110 cursor-pointer"
          :style="{ background: getPresetCss(preset) }"
          @click="applyPreset(preset)"
        />
      </div>
    </div>

    <!-- Lista de paradas de cor -->
    <div class="max-h-[154px] divide-y divide-[var(--line-subtle)] overflow-y-auto">
      <div
        v-for="stop in stops"
        :key="stop.id"
        class="flex items-center justify-between gap-2.5 px-4 py-2 transition-colors"
        :class="activeStopId === stop.id ? 'bg-white/[0.03]' : 'hover:bg-white/[0.015]'"
        @click="activeStopId = stop.id"
      >
        <div class="flex items-center gap-2">
          <label
            class="relative block h-7 w-7 shrink-0 cursor-pointer border border-[var(--line-strong)]"
            :style="{ backgroundColor: stop.color }"
            :title="`Cor ${stop.color}`"
          >
            <input
              type="color"
              :aria-label="`Cor da parada ${stop.position}%`"
              :value="stop.color"
              class="sr-only"
              @input="updateStopColor(stop.id, ($event.target as HTMLInputElement).value)"
            />
          </label>
          <input
            type="text"
            :value="stop.color"
            :aria-label="`HEX da parada ${stop.position}%`"
            class="font-mono-lex h-7 w-20 border border-[var(--line)] bg-transparent px-2 text-xs text-[var(--fg-0)] outline-none focus:border-[var(--lex-400)]"
            @change="updateStopColor(stop.id, ($event.target as HTMLInputElement).value)"
          />
        </div>

        <!-- Posição % -->
        <div class="flex items-center gap-1.5">
          <span class="font-mono-lex text-[10px] uppercase text-[var(--fg-3)]">Pos</span>
          <input
            type="range"
            min="0"
            max="100"
            :value="stop.position"
            aria-label="Posição da parada"
            class="w-20 accent-[var(--lex-500)]"
            @input="updateStopPosition(stop.id, Number(($event.target as HTMLInputElement).value))"
          />
          <span class="font-mono-lex w-8 text-right text-[11px] text-[var(--fg-1)]">
            {{ stop.position }}%
          </span>
        </div>

        <!-- Opacidade % -->
        <div class="flex items-center gap-1.5">
          <span class="font-mono-lex text-[10px] uppercase text-[var(--fg-3)]">Alfa</span>
          <input
            type="range"
            min="0"
            max="100"
            :value="stop.opacity"
            aria-label="Opacidade da parada"
            class="w-16 accent-[var(--lex-500)]"
            @input="updateStopOpacity(stop.id, Number(($event.target as HTMLInputElement).value))"
          />
          <span class="font-mono-lex w-8 text-right text-[11px] text-[var(--fg-2)]">
            {{ stop.opacity }}%
          </span>
        </div>

        <button
          type="button"
          :disabled="stops.length <= 2"
          aria-label="Remover parada"
          title="Remover parada"
          class="flex h-7 w-7 items-center justify-center text-[var(--fg-3)] transition-colors hover:text-[var(--err)] disabled:opacity-25 cursor-pointer"
          @click.stop="removeStop(stop.id)"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <!-- Barra de exportação (CSS / Tailwind) -->
    <div class="flex items-center gap-2.5 border-t border-[var(--line)] px-4 py-3">
      <div class="flex shrink-0 items-center border border-[var(--line)]">
        <button
          type="button"
          class="font-mono-lex px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer"
          :class="
            exportFormat === 'css'
              ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
              : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
          "
          @click="exportFormat = 'css'"
        >
          CSS
        </button>
        <button
          type="button"
          class="font-mono-lex border-l border-[var(--line)] px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer"
          :class="
            exportFormat === 'tailwind'
              ? 'bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
              : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
          "
          @click="exportFormat = 'tailwind'"
        >
          Tailwind
        </button>
      </div>

      <BaseInput
        :model-value="exportOutput"
        aria-label="Código do gradiente"
        mono
        readonly
        class="flex-1"
      />

      <BaseButton size="md" @click="copyOutput">
        <Check v-if="copied" class="h-4 w-4" />
        <Copy v-else class="h-4 w-4" />
        {{ copied ? 'Copiado' : 'Copiar' }}
      </BaseButton>
    </div>
  </div>
</template>

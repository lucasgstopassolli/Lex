<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Copy, Check } from 'lucide-vue-next';
import {
  clamp,
  formatHsl,
  formatRgb,
  hsvToRgb,
  parseColorString,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from './lib/color';
import { useUiStore } from '@/stores/ui';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import IconButton from '@/components/ui/IconButton.vue';

const ui = useUiStore();

const h = ref(236);
const s = ref(74);
const v = ref(100);

const svBoardRef = ref<HTMLElement | null>(null);
const hueBarRef = ref<HTMLElement | null>(null);
const copiedField = ref<string | null>(null);

const baseHueRgb = computed(() => hsvToRgb(h.value, 100, 100));
const currentRgb = computed(() => hsvToRgb(h.value, s.value, v.value));
const currentHex = computed(() => rgbToHex(currentRgb.value));
const currentHsl = computed(() => rgbToHsl(currentRgb.value));

const hexInput = ref(currentHex.value);
const rgbInput = ref(formatRgb(currentRgb.value));
const hslInput = ref(formatHsl(currentHsl.value));

watch([h, s, v], () => {
  hexInput.value = currentHex.value;
  rgbInput.value = formatRgb(currentRgb.value);
  hslInput.value = formatHsl(currentHsl.value);
});

function updateSvFromClient(clientX: number, clientY: number): void {
  const el = svBoardRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  s.value = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
  v.value = clamp(100 - ((clientY - rect.top) / rect.height) * 100, 0, 100);
}

function updateHueFromClient(clientX: number): void {
  const el = hueBarRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  h.value = clamp(((clientX - rect.left) / rect.width) * 360, 0, 360);
}

function onSvPointerDown(event: PointerEvent): void {
  const el = svBoardRef.value;
  if (!el) return;
  el.setPointerCapture(event.pointerId);
  updateSvFromClient(event.clientX, event.clientY);
}

function onSvPointerMove(event: PointerEvent): void {
  if (event.buttons === 0) return;
  updateSvFromClient(event.clientX, event.clientY);
}

function onHuePointerDown(event: PointerEvent): void {
  const el = hueBarRef.value;
  if (!el) return;
  el.setPointerCapture(event.pointerId);
  updateHueFromClient(event.clientX);
}

function onHuePointerMove(event: PointerEvent): void {
  if (event.buttons === 0) return;
  updateHueFromClient(event.clientX);
}

function onSvKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 10 : 2;
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    s.value = clamp(s.value + step, 0, 100);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    s.value = clamp(s.value - step, 0, 100);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    v.value = clamp(v.value + step, 0, 100);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    v.value = clamp(v.value - step, 0, 100);
  }
}

function onHueKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 15 : 3;
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault();
    h.value = clamp(h.value + step, 0, 360);
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    event.preventDefault();
    h.value = clamp(h.value - step, 0, 360);
  }
}

function applyManualColor(raw: string): void {
  const parsed = parseColorString(raw);
  if (!parsed) return;
  const hsv = rgbToHsv(parsed);
  h.value = hsv.h;
  s.value = hsv.s;
  v.value = hsv.v;
}

async function copyValue(field: string, value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    copiedField.value = field;
    ui.notify('copyContent');
    setTimeout(() => {
      if (copiedField.value === field) copiedField.value = null;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}
</script>

<template>
  <div class="grid grid-cols-[1.1fr_1fr] gap-4">
    <BaseCard padding="md" class="flex flex-col gap-4">
      <!-- S/V square -->
      <div
        ref="svBoardRef"
        tabindex="0"
        role="slider"
        aria-label="Seletor de saturação e brilho (use as setas para ajustar)"
        :aria-valuetext="`Saturação ${Math.round(s)}%, Brilho ${Math.round(v)}%`"
        class="relative h-56 w-full cursor-crosshair select-none overflow-hidden rounded-[var(--radius-sm)] border border-[var(--line-strong)]"
        :style="{ backgroundColor: `rgb(${baseHueRgb.r}, ${baseHueRgb.g}, ${baseHueRgb.b})` }"
        @pointerdown="onSvPointerDown"
        @pointermove="onSvPointerMove"
        @keydown="onSvKeydown"
      >
        <div class="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div class="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        <div
          class="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]"
          :style="{ left: `${s}%`, top: `${100 - v}%` }"
        />
      </div>

      <!-- Hue strip -->
      <div
        ref="hueBarRef"
        tabindex="0"
        role="slider"
        aria-label="Matiz (Hue)"
        :aria-valuenow="Math.round(h)"
        aria-valuemin="0"
        aria-valuemax="360"
        class="relative h-5 w-full cursor-ew-resize select-none rounded-full border border-[var(--line-strong)]"
        style="
          background: linear-gradient(
            to right,
            #ff0000 0%,
            #ffff00 17%,
            #00ff00 33%,
            #00ffff 50%,
            #0000ff 67%,
            #ff00ff 83%,
            #ff0000 100%
          );
        "
        @pointerdown="onHuePointerDown"
        @pointermove="onHuePointerMove"
        @keydown="onHueKeydown"
      >
        <div
          class="pointer-events-none absolute top-1/2 h-6 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--bg-0)] shadow"
          :style="{ left: `${(h / 360) * 100}%` }"
        />
      </div>
    </BaseCard>

    <BaseCard padding="md" class="flex flex-col justify-between gap-4">
      <div class="flex items-center gap-3.5">
        <div
          class="h-14 w-14 shrink-0 rounded-[var(--radius-sm)] border border-[var(--line-strong)]"
          :style="{ backgroundColor: currentHex }"
        />
        <div class="min-w-0">
          <div class="font-mono-lex text-lg font-bold text-[var(--fg-0)]">
            {{ currentHex }}
          </div>
          <p class="text-[13px] text-[var(--fg-2)]">Edite ou copie qualquer formato</p>
        </div>
      </div>

      <div class="space-y-3">
        <div
          v-for="field in [
            { key: 'hex', label: 'HEX', model: hexInput },
            { key: 'rgb', label: 'RGB', model: rgbInput },
            { key: 'hsl', label: 'HSL', model: hslInput },
          ]"
          :key="field.key"
          class="flex items-center gap-2.5"
        >
          <span class="w-10 shrink-0 font-mono-lex text-xs font-semibold text-[var(--fg-2)]">
            {{ field.label }}
          </span>
          <BaseInput
            :model-value="field.model"
            :aria-label="`Valor ${field.label}`"
            mono
            @change="applyManualColor"
          >
            <template #suffix>
              <IconButton
                :label="`Copiar ${field.label}`"
                size="sm"
                variant="ghost"
                @click="copyValue(field.key, field.model)"
              >
                <Check v-if="copiedField === field.key" class="h-4 w-4 text-[var(--ok)]" />
                <Copy v-else class="h-4 w-4" />
              </IconButton>
            </template>
          </BaseInput>
        </div>
      </div>
    </BaseCard>
  </div>
</template>

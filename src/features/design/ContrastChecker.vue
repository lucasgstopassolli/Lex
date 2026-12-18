<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ArrowLeftRight, Check, Copy, RotateCcw, Sparkles } from 'lucide-vue-next';
import {
  evaluateContrast,
  suggestAccessibleForeground,
  type WcagLevel,
} from './lib/contrast';
import { hexToRgb, rgbToHex } from './lib/color';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import BaseInput from '@/components/ui/BaseInput.vue';
import Badge from '@/components/ui/Badge.vue';
import IconButton from '@/components/ui/IconButton.vue';

const DEFAULT_BG = '#070911';
const DEFAULT_FG = '#F4F6FF';

const bgColor = ref(DEFAULT_BG);
const fgColor = ref(DEFAULT_FG);
const bgText = ref(DEFAULT_BG);
const fgText = ref(DEFAULT_FG);
const copiedField = ref<'bg' | 'fg' | null>(null);
const hydrated = ref(false);

const result = computed(() => evaluateContrast(bgColor.value, fgColor.value));

const suggestedFg = computed(() =>
  result.value.normal === 'FAIL'
    ? suggestAccessibleForeground(bgColor.value, fgColor.value, 4.5)
    : null,
);

const scoreSummary = computed<{ label: string; colorClass: string; barColor: string }>(() => {
  if (result.value.normal === 'AAA') {
    return {
      label: 'Excelente',
      colorClass: 'text-[var(--ok)]',
      barColor: 'var(--ok)',
    };
  }
  if (result.value.normal === 'AA') {
    return {
      label: 'Aprovado AA',
      colorClass: 'text-[var(--lex-400)]',
      barColor: 'var(--lex-400)',
    };
  }
  if (result.value.large === 'AA') {
    return {
      label: 'Apenas grande',
      colorClass: 'text-[var(--warn)]',
      barColor: 'var(--warn)',
    };
  }
  return {
    label: 'Insuficiente',
    colorClass: 'text-[var(--err)]',
    barColor: 'var(--err)',
  };
});

/**
 * Logarithmic-like scale percent (1..21) so thresholds 3.0, 4.5, 7.0 are visually readable.
 */
function ratioToScalePercent(ratio: number): number {
  const clamped = Math.max(1, Math.min(21, ratio));
  return Math.round((Math.log(clamped) / Math.log(21)) * 100);
}

const scalePercent = computed(() => ratioToScalePercent(result.value.ratio));
const tick3 = ratioToScalePercent(3);
const tick45 = ratioToScalePercent(4.5);
const tick7 = ratioToScalePercent(7);

function badgeVariant(level: WcagLevel): 'success' | 'info' | 'danger' {
  if (level === 'AAA') return 'success';
  if (level === 'AA') return 'info';
  return 'danger';
}

function normalizeHexInput(value: string): string | null {
  const rgb = hexToRgb(value);
  return rgb ? rgbToHex(rgb) : null;
}

function onBgPicker(value: string): void {
  bgColor.value = value.toUpperCase();
  bgText.value = value.toUpperCase();
}

function onFgPicker(value: string): void {
  fgColor.value = value.toUpperCase();
  fgText.value = value.toUpperCase();
}

function onBgText(value: string): void {
  bgText.value = value;
  const normalized = normalizeHexInput(value);
  if (normalized) {
    bgColor.value = normalized;
  }
}

function onFgText(value: string): void {
  fgText.value = value;
  const normalized = normalizeHexInput(value);
  if (normalized) {
    fgColor.value = normalized;
  }
}

function swapColors(): void {
  const prevBg = bgColor.value;
  bgColor.value = fgColor.value;
  bgText.value = fgColor.value;
  fgColor.value = prevBg;
  fgText.value = prevBg;
}

function applySuggestion(): void {
  if (!suggestedFg.value) return;
  fgColor.value = suggestedFg.value;
  fgText.value = suggestedFg.value;
}

async function resetContrast(): Promise<void> {
  hydrated.value = false;
  bgColor.value = DEFAULT_BG;
  bgText.value = DEFAULT_BG;
  fgColor.value = DEFAULT_FG;
  fgText.value = DEFAULT_FG;
  try {
    await setStorageValue('contrastState', null);
  } catch {
    // Ignore storage error
  }
  await nextTick();
  hydrated.value = true;
}

onMounted(async () => {
  try {
    const saved = await getStorageValue('contrastState');
    if (saved && saved.bgColor && saved.fgColor) {
      bgColor.value = saved.bgColor;
      bgText.value = saved.bgColor;
      fgColor.value = saved.fgColor;
      fgText.value = saved.fgColor;
    }
  } catch {
    // Fallback to defaults
  } finally {
    hydrated.value = true;
  }
});

watch([bgColor, fgColor], () => {
  if (!hydrated.value) return;
  void setStorageValue('contrastState', {
    bgColor: bgColor.value,
    fgColor: fgColor.value,
  });
});

async function copyColor(field: 'bg' | 'fg'): Promise<void> {
  const hex = field === 'bg' ? bgColor.value : fgColor.value;
  try {
    await navigator.clipboard.writeText(hex);
    copiedField.value = field;
    setTimeout(() => {
      if (copiedField.value === field) copiedField.value = null;
    }, 1400);
  } catch {
    // Ignore clipboard errors in restricted contexts
  }
}
</script>

<template>
  <div class="draft-frame">
    <!-- Linha 1: Controles de cor -->
    <div class="grid grid-cols-[1fr_auto_1fr] items-end gap-3 border-b border-[var(--line)] px-4 py-3">
      <div>
        <span class="font-mono-lex mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
          Fundo
        </span>
        <div class="flex items-center gap-2">
          <label
            class="relative block h-10 w-10 shrink-0 cursor-pointer border border-[var(--line-strong)] transition-opacity hover:opacity-90"
            :style="{ backgroundColor: bgColor }"
            title="Escolher cor de fundo"
          >
            <input
              type="color"
              aria-label="Seletor cor de fundo"
              :value="bgColor"
              class="sr-only"
              @input="onBgPicker(($event.target as HTMLInputElement).value)"
            />
          </label>
          <BaseInput
            :model-value="bgText"
            aria-label="HEX cor de fundo"
            mono
            class="flex-1"
            @update:model-value="onBgText"
          />
          <IconButton
            :label="`Copiar ${bgColor}`"
            variant="ghost"
            size="sm"
            @click="copyColor('bg')"
          >
            <Check v-if="copiedField === 'bg'" class="h-3.5 w-3.5 text-[var(--ok)]" />
            <Copy v-else class="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>

      <div class="mb-0.5 flex items-center gap-0.5">
        <IconButton label="Inverter cores" variant="ghost" @click="swapColors">
          <ArrowLeftRight class="h-4 w-4" />
        </IconButton>
        <IconButton label="Reiniciar contraste" variant="ghost" @click="resetContrast">
          <RotateCcw class="h-3.5 w-3.5" />
        </IconButton>
      </div>

      <div>
        <span class="font-mono-lex mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
          Texto
        </span>
        <div class="flex items-center gap-2">
          <label
            class="relative block h-10 w-10 shrink-0 cursor-pointer border border-[var(--line-strong)] transition-opacity hover:opacity-90"
            :style="{ backgroundColor: fgColor }"
            title="Escolher cor do texto"
          >
            <input
              type="color"
              aria-label="Seletor cor do texto"
              :value="fgColor"
              class="sr-only"
              @input="onFgPicker(($event.target as HTMLInputElement).value)"
            />
          </label>
          <BaseInput
            :model-value="fgText"
            aria-label="HEX cor do texto"
            mono
            class="flex-1"
            @update:model-value="onFgText"
          />
          <IconButton
            :label="`Copiar ${fgColor}`"
            variant="ghost"
            size="sm"
            @click="copyColor('fg')"
          >
            <Check v-if="copiedField === 'fg'" class="h-3.5 w-3.5 text-[var(--ok)]" />
            <Copy v-else class="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>
    </div>

    <!-- Linha 2: Pré-visualização ao vivo (Texto + UI) -->
    <div
      class="border-b border-[var(--line)] px-5 py-4 transition-colors"
      :style="{ backgroundColor: bgColor, color: fgColor }"
    >
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0 flex-1 space-y-1">
          <p class="font-mono-lex text-[10px] uppercase tracking-[0.14em] opacity-70">
            Pré-visualização WCAG 2.1
          </p>
          <p class="text-lg font-bold leading-snug tracking-tight">
            Legibilidade real em títulos e parágrafos
          </p>
          <p class="text-[13px] leading-relaxed opacity-90">
            O contraste adequado garante leitura confortável para todas as pessoas, inclusive em
            telas com baixa luminosidade.
          </p>
        </div>

        <div class="flex shrink-0 flex-col items-end gap-2 pt-1">
          <span
            class="px-3 py-1.5 text-xs font-semibold"
            :style="{ backgroundColor: fgColor, color: bgColor }"
          >
            Botão primário
          </span>
          <span
            class="border px-3 py-1 text-[11px] font-medium"
            :style="{ borderColor: fgColor }"
          >
            Borda UI
          </span>
        </div>
      </div>
    </div>

    <!-- Linha 3: Razão + Escala visual | Critérios WCAG -->
    <div class="grid grid-cols-[1.05fr_1.35fr] divide-x divide-[var(--line)]">
      <!-- Pontuação e régua de contraste -->
      <div class="flex flex-col justify-between gap-3 px-4 py-3.5">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-lex text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
              Razão
            </span>
            <span class="font-mono-lex text-[11px] font-semibold" :class="scoreSummary.colorClass">
              {{ scoreSummary.label }}
            </span>
          </div>

          <div
            data-testid="contrast-ratio"
            class="mt-1 font-mono-lex text-3xl font-light tracking-tight text-[var(--fg-0)]"
          >
            {{ result.formattedRatio }}
          </div>
        </div>

        <!-- Régua logarítmica 1:1 -> 21:1 -->
        <div class="space-y-1.5">
          <div class="relative h-[4px] w-full bg-[var(--line)]">
            <div
              class="h-full transition-all duration-150"
              :style="{ width: `${scalePercent}%`, backgroundColor: scoreSummary.barColor }"
            />
            <span
              class="absolute -top-1 h-3 w-[1px] bg-[var(--fg-3)]"
              :style="{ left: `${tick3}%` }"
              title="3.0:1 (AA Grande / UI)"
            />
            <span
              class="absolute -top-1 h-3 w-[1px] bg-[var(--fg-2)]"
              :style="{ left: `${tick45}%` }"
              title="4.5:1 (AA Normal)"
            />
            <span
              class="absolute -top-1 h-3 w-[1px] bg-[var(--fg-1)]"
              :style="{ left: `${tick7}%` }"
              title="7.0:1 (AAA Normal)"
            />
          </div>
          <div class="font-mono-lex flex justify-between text-[10px] text-[var(--fg-3)]">
            <span>1:1</span>
            <span>3.0</span>
            <span>4.5</span>
            <span>7.0</span>
            <span>21:1</span>
          </div>
        </div>

        <!-- Sugestão automática quando falha AA -->
        <button
          v-if="suggestedFg"
          type="button"
          class="flex items-center justify-between gap-2 border border-[var(--line-strong)] px-2.5 py-1.5 text-left text-xs text-[var(--fg-1)] transition-colors hover:border-[var(--lex-400)] hover:text-[var(--fg-0)] cursor-pointer"
          @click="applySuggestion"
        >
          <span class="flex items-center gap-1.5">
            <Sparkles class="h-3.5 w-3.5 text-[var(--lex-400)]" />
            Corrigir texto para AA
          </span>
          <span class="flex items-center gap-1.5 font-mono-lex text-[11px] text-[var(--fg-2)]">
            <span
              class="h-3 w-3 border border-[var(--line-strong)]"
              :style="{ backgroundColor: suggestedFg }"
            />
            {{ suggestedFg }}
          </span>
        </button>
      </div>

      <!-- Tabela de critérios WCAG 2.1 -->
      <div class="divide-y divide-[var(--line-subtle)]">
        <div class="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div class="text-[13px] font-medium text-[var(--fg-0)]">Texto normal</div>
            <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">14px+ · mín. 4.5:1</div>
          </div>
          <Badge data-testid="badge-normal" :variant="badgeVariant(result.normal)">
            {{ result.normal }}
          </Badge>
        </div>

        <div class="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div class="text-[13px] font-medium text-[var(--fg-0)]">Texto grande</div>
            <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">18px+ ou 14px bold · mín. 3.0:1</div>
          </div>
          <Badge data-testid="badge-large" :variant="badgeVariant(result.large)">
            {{ result.large }}
          </Badge>
        </div>

        <div class="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div class="text-[13px] font-medium text-[var(--fg-0)]">Componentes UI</div>
            <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">Ícones, botões e bordas · mín. 3.0:1</div>
          </div>
          <Badge data-testid="badge-ui" :variant="badgeVariant(result.ui)">
            {{ result.ui }}
          </Badge>
        </div>
      </div>
    </div>
  </div>
</template>

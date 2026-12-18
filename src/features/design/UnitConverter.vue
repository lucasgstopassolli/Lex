<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Check, Copy, RotateCcw } from 'lucide-vue-next';
import {
  COMMON_PX_SCALE,
  convertFromPx,
  DEFAULT_UNIT_STATE,
  toPxFromUnit,
  type UnitConversionInput,
} from './lib/units';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { useUiStore } from '@/stores/ui';

const ui = useUiStore();

const state = ref<UnitConversionInput>({ ...DEFAULT_UNIT_STATE });
const copiedKey = ref<string | null>(null);
const hydrated = ref(false);

const converted = computed(() => convertFromPx(state.value));

function updateFromUnit(unit: 'px' | 'rem' | 'em' | 'vw' | 'vh', raw: string): void {
  const num = Number(raw);
  if (Number.isNaN(num)) return;
  state.value.px = toPxFromUnit(
    num,
    unit,
    state.value.baseFontSize,
    state.value.viewportWidth,
    state.value.viewportHeight,
  );
}

async function copyUnit(key: string, text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    copiedKey.value = key;
    ui.notify('copyContent');
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

async function resetUnits(): Promise<void> {
  hydrated.value = false;
  state.value = { ...DEFAULT_UNIT_STATE };
  try {
    await setStorageValue('unitsState', null);
  } catch {
    // Ignore
  }
  await nextTick();
  hydrated.value = true;
}

onMounted(async () => {
  try {
    const saved = await getStorageValue('unitsState');
    if (saved) {
      state.value = { ...DEFAULT_UNIT_STATE, ...saved };
    }
  } catch {
    // Ignore
  } finally {
    hydrated.value = true;
  }
});

watch(
  state,
  () => {
    if (!hydrated.value) return;
    void setStorageValue('unitsState', { ...state.value });
  },
  { deep: true },
);
</script>

<template>
  <div class="draft-frame">
    <!-- Base configurável -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2.5">
      <div class="flex items-center gap-4">
        <label class="flex items-center gap-1.5 text-xs text-[var(--fg-2)]">
          <span class="font-mono-lex text-[11px] uppercase text-[var(--fg-3)]">Root</span>
          <input
            v-model.number="state.baseFontSize"
            type="number"
            min="8"
            max="32"
            class="font-mono-lex w-12 border border-[var(--line)] bg-transparent px-1.5 py-0.5 text-xs text-[var(--fg-0)] outline-none focus:border-[var(--lex-400)]"
          />
          <span class="font-mono-lex text-[11px] text-[var(--fg-3)]">px</span>
        </label>

        <label class="flex items-center gap-1.5 text-xs text-[var(--fg-2)]">
          <span class="font-mono-lex text-[11px] uppercase text-[var(--fg-3)]">Viewport</span>
          <input
            v-model.number="state.viewportWidth"
            type="number"
            min="320"
            max="3840"
            class="font-mono-lex w-16 border border-[var(--line)] bg-transparent px-1.5 py-0.5 text-xs text-[var(--fg-0)] outline-none focus:border-[var(--lex-400)]"
          />
          <span class="font-mono-lex text-[11px] text-[var(--fg-3)]">×</span>
          <input
            v-model.number="state.viewportHeight"
            type="number"
            min="320"
            max="2160"
            class="font-mono-lex w-16 border border-[var(--line)] bg-transparent px-1.5 py-0.5 text-xs text-[var(--fg-0)] outline-none focus:border-[var(--lex-400)]"
          />
        </label>
      </div>

      <button
        type="button"
        title="Reiniciar conversor"
        class="flex h-7 items-center gap-1 text-[11px] text-[var(--fg-2)] hover:text-[var(--fg-0)] cursor-pointer"
        @click="resetUnits"
      >
        <RotateCcw class="h-3.5 w-3.5" />
        Reiniciar
      </button>
    </div>

    <!-- Entradas bidirecionais -->
    <div class="grid grid-cols-5 divide-x divide-[var(--line)] border-b border-[var(--line)]">
      <div
        v-for="item in [
          { unit: 'px' as const, value: converted.px },
          { unit: 'rem' as const, value: converted.rem },
          { unit: 'em' as const, value: converted.em },
          { unit: 'vw' as const, value: converted.vw },
          { unit: 'vh' as const, value: converted.vh },
        ]"
        :key="item.unit"
        class="p-3"
      >
        <div class="flex items-center justify-between">
          <span class="font-mono-lex text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--fg-3)]">
            {{ item.unit }}
          </span>
          <button
            type="button"
            :title="`Copiar ${item.value}${item.unit}`"
            class="text-[var(--fg-3)] hover:text-[var(--fg-0)] cursor-pointer"
            @click="copyUnit(item.unit, `${item.value}${item.unit}`)"
          >
            <Check v-if="copiedKey === item.unit" class="h-3 w-3 text-[var(--ok)]" />
            <Copy v-else class="h-3 w-3" />
          </button>
        </div>
        <input
          type="number"
          step="any"
          :value="item.value"
          :aria-label="`Valor em ${item.unit}`"
          class="font-mono-lex mt-1 w-full bg-transparent text-base font-semibold text-[var(--fg-0)] outline-none"
          @input="updateFromUnit(item.unit, ($event.target as HTMLInputElement).value)"
        />
      </div>
    </div>

    <!-- Tabela rápida de escala -->
    <div class="px-4 py-2.5">
      <div class="font-mono-lex mb-2 text-[10px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
        Escala rápida (clique para copiar em rem)
      </div>
      <div class="grid grid-cols-4 gap-1.5">
        <button
          v-for="px in COMMON_PX_SCALE"
          :key="px"
          type="button"
          class="flex items-center justify-between border border-[var(--line)] px-2.5 py-1.5 font-mono-lex text-[11px] transition-colors hover:border-[var(--lex-400)] cursor-pointer"
          @click="
            state.px = px;
            copyUnit(`scale-${px}`, `${Number((px / (state.baseFontSize || 16)).toFixed(4))}rem`);
          "
        >
          <span class="text-[var(--fg-2)]">{{ px }}px</span>
          <span class="font-semibold text-[var(--fg-0)]">
            {{
              copiedKey === `scale-${px}`
                ? 'Copiado'
                : `${Number((px / (state.baseFontSize || 16)).toFixed(3))}rem`
            }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

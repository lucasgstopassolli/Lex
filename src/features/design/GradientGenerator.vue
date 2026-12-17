<script setup lang="ts">
import { computed, ref } from 'vue';
import { Copy, Check } from 'lucide-vue-next';
import { buildGradientCss, type GradientType } from './lib/gradient';
import { useUiStore } from '@/stores/ui';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';

const ui = useUiStore();

const type = ref<GradientType>('linear');
const angle = ref(135);
const color1 = ref('#525BFF');
const color2 = ref('#1B2069');
const hex1 = ref('#525BFF');
const hex2 = ref('#1B2069');
const copied = ref(false);

const cssOutput = computed(() =>
  buildGradientCss({
    type: type.value,
    angle: angle.value,
    color1: color1.value,
    color2: color2.value,
  }),
);

function syncHex(which: 1 | 2, value: string): void {
  if (which === 1) hex1.value = value;
  else hex2.value = value;

  const normalized = value.startsWith('#') ? value : `#${value}`;
  if (/^#[0-9A-F]{6}$/i.test(normalized)) {
    if (which === 1) color1.value = normalized.toUpperCase();
    else color2.value = normalized.toUpperCase();
  }
}

function onPicker(which: 1 | 2, value: string): void {
  const upper = value.toUpperCase();
  if (which === 1) {
    color1.value = upper;
    hex1.value = upper;
  } else {
    color2.value = upper;
    hex2.value = upper;
  }
}

async function copyCss(): Promise<void> {
  try {
    await navigator.clipboard.writeText(cssOutput.value);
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
  <div class="space-y-4">
    <div
      class="h-32 w-full rounded-[var(--radius-md)] border border-[var(--line-strong)] transition-all"
      :style="{ background: cssOutput }"
    />

    <BaseCard padding="md" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <SegmentedControl
          :model-value="type"
          :options="[
            { value: 'linear', label: 'Linear' },
            { value: 'radial', label: 'Radial' },
          ]"
          @update:model-value="type = $event as GradientType"
        />

        <div v-if="type === 'linear'" class="flex items-center gap-3">
          <span class="text-[13px] text-[var(--fg-2)]">Ângulo</span>
          <input
            v-model.number="angle"
            type="range"
            min="0"
            max="360"
            aria-label="Ângulo do gradiente"
            class="w-36 accent-[var(--lex-500)]"
          />
          <span class="w-11 text-right font-mono-lex text-sm text-[var(--fg-0)]">
            {{ angle }}°
          </span>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <span class="mb-1.5 block text-[13px] font-medium text-[var(--fg-1)]">Cor 1</span>
          <div class="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Cor 1"
              :value="color1"
              class="h-11 w-12 shrink-0 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-transparent p-1"
              @input="onPicker(1, ($event.target as HTMLInputElement).value)"
            />
            <BaseInput
              :model-value="hex1"
              aria-label="HEX Cor 1"
              mono
              @update:model-value="syncHex(1, $event)"
            />
          </div>
        </div>

        <div>
          <span class="mb-1.5 block text-[13px] font-medium text-[var(--fg-1)]">Cor 2</span>
          <div class="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Cor 2"
              :value="color2"
              class="h-11 w-12 shrink-0 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-transparent p-1"
              @input="onPicker(2, ($event.target as HTMLInputElement).value)"
            />
            <BaseInput
              :model-value="hex2"
              aria-label="HEX Cor 2"
              mono
              @update:model-value="syncHex(2, $event)"
            />
          </div>
        </div>
      </div>

      <div class="flex items-center gap-3 pt-1">
        <BaseInput :model-value="cssOutput" aria-label="CSS do gradiente" mono readonly />
        <BaseButton size="lg" @click="copyCss">
          <Check v-if="copied" class="h-4 w-4" />
          <Copy v-else class="h-4 w-4" />
          {{ copied ? 'Copiado' : 'Copiar CSS' }}
        </BaseButton>
      </div>
    </BaseCard>
  </div>
</template>

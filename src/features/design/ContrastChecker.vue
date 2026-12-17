<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowLeftRight } from 'lucide-vue-next';
import { evaluateContrast, type WcagLevel } from './lib/contrast';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import Badge from '@/components/ui/Badge.vue';
import IconButton from '@/components/ui/IconButton.vue';

const bgColor = ref('#0C0F1C');
const fgColor = ref('#F4F6FF');
const bgText = ref('#0C0F1C');
const fgText = ref('#F4F6FF');

const result = computed(() => evaluateContrast(bgColor.value, fgColor.value));

function badgeVariant(level: WcagLevel): 'success' | 'info' | 'danger' {
  if (level === 'AAA') return 'success';
  if (level === 'AA') return 'info';
  return 'danger';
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
  const normalized = value.startsWith('#') ? value : `#${value}`;
  if (/^#[0-9A-F]{6}$/i.test(normalized)) {
    bgColor.value = normalized.toUpperCase();
  }
}

function onFgText(value: string): void {
  fgText.value = value;
  const normalized = value.startsWith('#') ? value : `#${value}`;
  if (/^#[0-9A-F]{6}$/i.test(normalized)) {
    fgColor.value = normalized.toUpperCase();
  }
}

function swapColors(): void {
  const prevBg = bgColor.value;
  bgColor.value = fgColor.value;
  bgText.value = fgColor.value;
  fgColor.value = prevBg;
  fgText.value = prevBg;
}
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="md">
      <div class="grid grid-cols-[1fr_auto_1fr] items-end gap-4">
        <div>
          <span class="mb-1.5 block text-[13px] font-medium text-[var(--fg-1)]">Cor de fundo</span>
          <div class="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Seletor cor de fundo"
              :value="bgColor"
              class="h-11 w-12 shrink-0 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-transparent p-1"
              @input="onBgPicker(($event.target as HTMLInputElement).value)"
            />
            <BaseInput
              :model-value="bgText"
              aria-label="HEX cor de fundo"
              mono
              @update:model-value="onBgText"
            />
          </div>
        </div>

        <IconButton label="Inverter cores" variant="surface" class="mb-0.5" @click="swapColors">
          <ArrowLeftRight class="h-[18px] w-[18px]" />
        </IconButton>

        <div>
          <span class="mb-1.5 block text-[13px] font-medium text-[var(--fg-1)]">Cor do texto</span>
          <div class="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Seletor cor do texto"
              :value="fgColor"
              class="h-11 w-12 shrink-0 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-transparent p-1"
              @input="onFgPicker(($event.target as HTMLInputElement).value)"
            />
            <BaseInput
              :model-value="fgText"
              aria-label="HEX cor do texto"
              mono
              @update:model-value="onFgText"
            />
          </div>
        </div>
      </div>
    </BaseCard>

    <div class="grid grid-cols-[1fr_1.3fr] gap-4">
      <BaseCard padding="md" class="flex flex-col justify-between gap-4">
        <div>
          <span class="text-[13px] font-medium text-[var(--fg-2)]">Razão de contraste</span>
          <div
            data-testid="contrast-ratio"
            class="mt-1 font-mono-lex text-3xl font-bold tracking-tight text-[var(--fg-0)]"
          >
            {{ result.formattedRatio }}
          </div>
        </div>

        <div class="space-y-2.5 border-t border-[var(--line)] pt-3.5">
          <div class="flex items-center justify-between text-[13px]">
            <span class="text-[var(--fg-2)]">Texto normal (14px+)</span>
            <Badge data-testid="badge-normal" :variant="badgeVariant(result.normal)">
              {{ result.normal }}
            </Badge>
          </div>
          <div class="flex items-center justify-between text-[13px]">
            <span class="text-[var(--fg-2)]">Texto grande (18px+)</span>
            <Badge data-testid="badge-large" :variant="badgeVariant(result.large)">
              {{ result.large }}
            </Badge>
          </div>
        </div>
      </BaseCard>

      <div
        class="flex flex-col justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--line-strong)] p-6 transition-colors"
        :style="{ backgroundColor: bgColor, color: fgColor }"
      >
        <p class="text-xl font-bold leading-snug">Pré-visualização WCAG 2.1</p>
        <p class="text-sm leading-relaxed opacity-90">
          O contraste adequado garante leitura confortável para todas as pessoas, inclusive em telas
          com baixa luminosidade.
        </p>
      </div>
    </div>
  </div>
</template>

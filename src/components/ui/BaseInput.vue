<script setup lang="ts">
import { computed, useSlots } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    label?: string;
    ariaLabel?: string;
    placeholder?: string;
    mono?: boolean;
    readonly?: boolean;
    disabled?: boolean;
    id?: string;
    type?: string;
  }>(),
  {
    label: '',
    ariaLabel: undefined,
    placeholder: '',
    mono: false,
    readonly: false,
    disabled: false,
    id: undefined,
    type: 'text',
  },
);

defineEmits<{
  'update:modelValue': [value: string];
  change: [value: string];
}>();

const slots = useSlots();
const hasPrefix = computed(() => Boolean(slots.prefix));
const hasSuffix = computed(() => Boolean(slots.suffix));
</script>

<template>
  <label class="block w-full">
    <span v-if="label" class="mb-1.5 block text-[13px] font-medium text-[var(--fg-1)]">
      {{ label }}
    </span>
    <div class="relative flex items-center">
      <div
        v-if="hasPrefix"
        class="pointer-events-none absolute left-3.5 flex items-center text-[var(--fg-3)]"
      >
        <slot name="prefix" />
      </div>
      <input
        :id="id"
        :type="type"
        :aria-label="ariaLabel || label || placeholder || undefined"
        :value="modelValue"
        :placeholder="placeholder"
        :readonly="props.readonly"
        :disabled="disabled"
        class="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg-1)] px-3.5 text-sm text-[var(--fg-0)] placeholder:text-[var(--fg-3)] transition-colors focus:border-[var(--lex-400)] focus:outline-none disabled:opacity-50"
        :class="[
          mono && 'font-mono-lex text-[13px]',
          hasPrefix && 'pl-10',
          hasSuffix && 'pr-12',
          props.readonly && 'text-[var(--fg-1)]',
        ]"
        @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @change="$emit('change', ($event.target as HTMLInputElement).value)"
      />
      <div v-if="hasSuffix" class="absolute right-1.5 flex items-center">
        <slot name="suffix" />
      </div>
    </div>
  </label>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean;
    label?: string;
    disabled?: boolean;
  }>(),
  {
    label: '',
    disabled: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

function toggle(current: boolean, disabled: boolean) {
  if (disabled) return;
  emit('update:modelValue', !current);
}
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label || 'Alternar'"
    :disabled="disabled"
    class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-[var(--dur-1)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
    :class="
      modelValue
        ? 'border-[var(--lex-400)] bg-[var(--lex-500)]'
        : 'border-[var(--line-strong)] bg-[var(--bg-1)]'
    "
    @click="toggle(modelValue, disabled)"
  >
    <span
      class="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-[var(--dur-1)]"
      :class="modelValue ? 'translate-x-6' : 'translate-x-1'"
    />
  </button>
</template>

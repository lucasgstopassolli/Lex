<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    variant?: 'ghost' | 'surface' | 'primary' | 'danger';
    size?: 'sm' | 'md';
    active?: boolean;
    disabled?: boolean;
  }>(),
  {
    variant: 'surface',
    size: 'md',
    active: false,
    disabled: false,
  },
);
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    class="inline-flex items-center justify-center transition-colors duration-[var(--dur-1)] cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
    :class="[
      size === 'sm' ? 'h-9 w-9' : 'h-10 w-10',
      variant === 'ghost' && 'text-[var(--fg-2)] hover:text-[var(--fg-0)] hover:bg-white/[0.05]',
      variant === 'surface' &&
        'bg-transparent text-[var(--fg-1)] border border-[var(--line)] hover:border-[var(--lex-400)] hover:text-[var(--fg-0)]',
      variant === 'primary' && 'bg-[var(--lex-500)] text-white hover:bg-[var(--lex-400)]',
      variant === 'danger' &&
        'bg-transparent text-[var(--err)] border border-[#fb718538] hover:bg-[#fb71851a]',
      active && 'border-[var(--lex-400)] bg-[#525bff22] text-[var(--lex-200)]',
    ]"
  >
    <slot />
  </button>
</template>

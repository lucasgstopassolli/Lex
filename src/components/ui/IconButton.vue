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
    class="inline-flex items-center justify-center rounded-[var(--radius-sm)] transition-colors duration-[var(--dur-1)] cursor-pointer select-none disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
    :class="[
      size === 'sm' ? 'h-9 w-9' : 'h-10 w-10',
      variant === 'ghost' && 'text-[var(--fg-2)] hover:text-[var(--fg-0)] hover:bg-white/6',
      variant === 'surface' &&
        'bg-[var(--bg-3)] text-[var(--fg-1)] border border-[var(--line)] hover:border-[var(--lex-400)] hover:text-[var(--fg-0)]',
      variant === 'primary' && 'bg-[var(--lex-500)] text-white hover:bg-[var(--lex-400)]',
      variant === 'danger' &&
        'bg-[#fb718514] text-[var(--err)] border border-[#fb718533] hover:bg-[#fb71852a]',
      active && 'border-[var(--lex-400)] bg-[#525bff24] text-[var(--lex-200)]',
    ]"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    loading?: boolean;
    block?: boolean;
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
    block: false,
  },
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-semibold transition-colors duration-[var(--dur-1)] cursor-pointer select-none whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
    :class="[
      block ? 'w-full' : '',
      size === 'sm' && 'h-9 px-3.5 text-[13px]',
      size === 'md' && 'h-10 px-4 text-sm',
      size === 'lg' && 'h-11 px-5 text-sm',
      variant === 'primary' && 'bg-[var(--lex-500)] text-white hover:bg-[var(--lex-400)]',
      variant === 'secondary' &&
        'bg-[var(--bg-3)] text-[var(--fg-0)] border border-[var(--line-strong)] hover:border-[var(--lex-400)] hover:bg-[#1d2340]',
      variant === 'ghost' &&
        'bg-transparent text-[var(--fg-1)] hover:bg-white/6 hover:text-[var(--fg-0)]',
      variant === 'danger' &&
        'bg-[#fb718518] text-[var(--err)] border border-[#fb718538] hover:bg-[#fb71852b]',
    ]"
  >
    <span
      v-if="loading"
      class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';
  }>(),
  {
    variant: 'neutral',
  },
);
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 border-l-2 pl-2 font-mono-lex text-xs font-semibold tracking-tight"
    :class="[
      variant === 'neutral' && 'border-[var(--line-strong)] text-[var(--fg-2)]',
      variant === 'brand' && 'border-[var(--lex-400)] text-[var(--lex-300)]',
      variant === 'success' && 'border-[var(--ok)] text-[var(--ok)]',
      variant === 'warning' && 'border-[var(--warn)] text-[var(--warn)]',
      variant === 'danger' && 'border-[var(--err)] text-[var(--err)]',
      variant === 'info' && 'border-[var(--info)] text-[var(--info)]',
    ]"
  >
    <slot />
  </span>
</template>

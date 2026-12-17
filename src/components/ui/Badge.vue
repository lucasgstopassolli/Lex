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
    class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-lex text-xs font-semibold tracking-tight"
    :class="[
      variant === 'neutral' && 'border-[var(--line-strong)] bg-white/6 text-[var(--fg-1)]',
      variant === 'brand' && 'border-[#7c87ff44] bg-[#525bff22] text-[var(--lex-200)]',
      variant === 'success' && 'border-[#34d39944] bg-[#34d39918] text-[var(--ok)]',
      variant === 'warning' && 'border-[#fbbf2444] bg-[#fbbf2418] text-[var(--warn)]',
      variant === 'danger' && 'border-[#fb718544] bg-[#fb718518] text-[var(--err)]',
      variant === 'info' && 'border-[#60a5fa44] bg-[#60a5fa18] text-[var(--info)]',
    ]"
  >
    <slot />
  </span>
</template>

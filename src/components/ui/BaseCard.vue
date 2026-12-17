<script setup lang="ts">
withDefaults(
  defineProps<{
    padding?: 'none' | 'sm' | 'md' | 'lg';
    elevated?: boolean;
  }>(),
  {
    padding: 'md',
    elevated: false,
  },
);
</script>

<template>
  <div
    class="rounded-[var(--radius-md)] border border-[var(--line)] transition-colors duration-[var(--dur-1)]"
    :class="[
      elevated ? 'bg-[var(--bg-2)] shadow-[var(--shadow-1)]' : 'bg-[var(--bg-2)]',
      padding === 'sm' && 'p-4',
      padding === 'md' && 'p-5',
      padding === 'lg' && 'p-6',
    ]"
  >
    <slot />
  </div>
</template>

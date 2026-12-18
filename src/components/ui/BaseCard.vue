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
    class="draft-frame"
    :class="[
      elevated && 'draft-frame--accent bg-[var(--bg-1)]/60',
      padding === 'sm' && 'p-3',
      padding === 'md' && 'p-3.5',
      padding === 'lg' && 'p-4',
    ]"
  >
    <slot />
  </div>
</template>

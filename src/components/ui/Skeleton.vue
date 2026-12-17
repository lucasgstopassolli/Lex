<script setup lang="ts">
withDefaults(
  defineProps<{
    height?: string;
    width?: string;
  }>(),
  {
    height: '16px',
    width: '100%',
  },
);
</script>

<template>
  <div
    class="animate-pulse rounded-[var(--radius-sm)] bg-white/8"
    :style="{ height, width }"
    aria-hidden="true"
  />
</template>

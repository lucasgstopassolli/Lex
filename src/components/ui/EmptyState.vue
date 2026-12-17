<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    description?: string;
  }>(),
  {
    description: '',
  },
);
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-3 py-10 px-6 text-center">
    <div
      v-if="$slots.icon"
      class="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] text-[var(--lex-300)]"
    >
      <slot name="icon" />
    </div>
    <h3 class="text-base font-semibold text-[var(--fg-0)]">{{ title }}</h3>
    <p v-if="description" class="max-w-sm text-sm text-[var(--fg-2)]">
      {{ description }}
    </p>
    <div v-if="$slots.action" class="mt-2">
      <slot name="action" />
    </div>
  </div>
</template>

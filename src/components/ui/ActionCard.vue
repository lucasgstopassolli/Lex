<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    description?: string;
    active?: boolean;
    badge?: string;
  }>(),
  {
    description: '',
    active: false,
    badge: '',
  },
);

defineEmits<{
  click: [];
}>();
</script>

<template>
  <button
    type="button"
    class="group flex w-full items-start gap-3 p-3 text-left transition-colors duration-[var(--dur-1)] cursor-pointer"
    :class="
      active
        ? 'bg-[#525bff14]'
        : 'bg-transparent hover:bg-white/[0.03]'
    "
    @click="$emit('click')"
  >
    <div
      class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center text-[var(--lex-300)] transition-transform duration-[var(--dur-1)] group-hover:translate-x-0.5"
    >
      <slot name="icon" />
    </div>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="truncate text-[15px] font-semibold text-[var(--fg-0)] group-hover:text-[var(--lex-200)] transition-colors">
          {{ title }}
        </span>
        <span
          v-if="badge"
          class="font-mono-lex text-xs font-medium text-[var(--lex-300)]"
        >
          {{ badge }}
        </span>
      </div>
      <p v-if="description" class="mt-1 line-clamp-2 text-[13px] leading-snug text-[var(--fg-2)]">
        {{ description }}
      </p>
    </div>
  </button>
</template>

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
    class="group flex w-full items-center gap-3.5 rounded-[var(--radius-md)] border p-4 text-left transition-colors duration-[var(--dur-1)] cursor-pointer"
    :class="
      active
        ? 'border-[var(--lex-400)] bg-[#525bff18]'
        : 'border-[var(--line)] bg-[var(--bg-2)] hover:border-[var(--line-strong)] hover:bg-[var(--bg-3)]'
    "
    @click="$emit('click')"
  >
    <div
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border transition-colors"
      :class="
        active
          ? 'border-[var(--lex-400)] bg-[#525bff28] text-[var(--lex-200)]'
          : 'border-[var(--line)] bg-[var(--bg-1)] text-[var(--lex-300)] group-hover:border-[var(--lex-400)]/50'
      "
    >
      <slot name="icon" />
    </div>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="truncate text-[15px] font-semibold text-[var(--fg-0)]">{{ title }}</span>
        <span
          v-if="badge"
          class="rounded-full bg-[#525bff24] px-2 py-0.5 font-mono-lex text-xs font-medium text-[var(--lex-200)]"
        >
          {{ badge }}
        </span>
      </div>
      <p v-if="description" class="mt-0.5 line-clamp-2 text-[13px] text-[var(--fg-2)]">
        {{ description }}
      </p>
    </div>
  </button>
</template>

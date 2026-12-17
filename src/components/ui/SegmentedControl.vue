<script setup lang="ts">
export interface SegmentOption {
  value: string;
  label: string;
  badge?: string | number;
}

defineProps<{
  modelValue: string;
  options: SegmentOption[];
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div
    role="tablist"
    class="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg-1)] p-1"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      class="inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3.5 text-[13px] font-semibold transition-colors duration-[var(--dur-1)] cursor-pointer"
      :class="
        modelValue === opt.value
          ? 'bg-[var(--lex-500)] text-white'
          : 'text-[var(--fg-2)] hover:text-[var(--fg-0)] hover:bg-white/5'
      "
      @click="$emit('update:modelValue', opt.value)"
    >
      <span>{{ opt.label }}</span>
      <span
        v-if="opt.badge !== undefined && opt.badge !== ''"
        class="rounded-full px-1.5 py-0.5 font-mono-lex text-[11px] leading-none"
        :class="
          modelValue === opt.value ? 'bg-white/20 text-white' : 'bg-white/8 text-[var(--fg-2)]'
        "
      >
        {{ opt.badge }}
      </span>
    </button>
  </div>
</template>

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
  <div role="tablist" class="inline-flex items-center gap-1 border-b border-[var(--line)]">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      class="relative inline-flex h-10 items-center gap-2 px-3.5 text-sm font-semibold transition-colors duration-[var(--dur-1)] cursor-pointer"
      :class="
        modelValue === opt.value
          ? 'text-[var(--fg-0)]'
          : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
      "
      @click="$emit('update:modelValue', opt.value)"
    >
      <span>{{ opt.label }}</span>
      <span
        v-if="opt.badge !== undefined && opt.badge !== ''"
        class="font-mono-lex text-xs"
        :class="modelValue === opt.value ? 'text-[var(--lex-300)]' : 'text-[var(--fg-3)]'"
      >
        {{ opt.badge }}
      </span>
      <span
        v-if="modelValue === opt.value"
        class="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-[var(--lex-400)]"
        aria-hidden="true"
      />
    </button>
  </div>
</template>

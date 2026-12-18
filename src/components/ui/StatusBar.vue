<script setup lang="ts">
import { useTabStore } from '@/stores/tab';

const tabStore = useTabStore();
</script>

<template>
  <footer
    class="flex h-9 shrink-0 items-center justify-between border-t border-[var(--line)] bg-[var(--bg-0)] px-4 font-mono-lex text-xs text-[var(--fg-3)]"
  >
    <div class="flex items-center gap-2.5">
      <span class="text-[var(--fg-2)]">Lex v2.0.0</span>
      <span>/</span>
      <span>Ctrl+Shift+2</span>
    </div>

    <div class="flex items-center gap-2">
      <span
        class="inline-block h-1.5 w-1.5 rounded-full"
        :class="tabStore.context.isHttp ? 'bg-[var(--ok)]' : 'bg-[var(--fg-3)]'"
      />
      <span>{{ tabStore.context.isHttp ? 'Aba pronta' : 'Página interna' }}</span>
    </div>
  </footer>
</template>

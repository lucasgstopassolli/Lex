<script setup lang="ts">
import { Globe, Search } from 'lucide-vue-next';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import Badge from './Badge.vue';

const tabStore = useTabStore();
const ui = useUiStore();
</script>

<template>
  <header
    class="flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--bg-1)] px-5"
  >
    <!-- Active tab context chip -->
    <div
      class="flex h-10 min-w-0 max-w-[360px] items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-3.5"
    >
      <img
        v-if="tabStore.context.favIconUrl"
        :src="tabStore.context.favIconUrl"
        alt=""
        class="h-4 w-4 shrink-0 rounded-xs"
      />
      <Globe v-else class="h-4 w-4 shrink-0 text-[var(--fg-3)]" />

      <span class="truncate font-mono-lex text-[13px] text-[var(--fg-1)]">
        {{ tabStore.context.hostname ?? 'Nova aba' }}
      </span>

      <Badge v-if="tabStore.context.isWordPress" variant="success">WP</Badge>
    </div>

    <div class="flex items-center gap-3">
      <button
        type="button"
        class="flex h-10 items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg-2)] px-3.5 text-[13px] text-[var(--fg-2)] transition-colors hover:border-[var(--lex-400)] hover:text-[var(--fg-0)] cursor-pointer"
        @click="ui.openCommandPalette()"
      >
        <Search class="h-4 w-4" />
        <span>Buscar...</span>
        <kbd
          class="rounded bg-white/8 px-1.5 py-0.5 font-mono-lex text-[11px] text-[var(--fg-1)]"
        >
          Ctrl+K
        </kbd>
      </button>

      <span class="font-brand-lex select-none pl-1 text-[28px] leading-none text-[var(--lex-200)]">
        Lex
      </span>
    </div>
  </header>
</template>

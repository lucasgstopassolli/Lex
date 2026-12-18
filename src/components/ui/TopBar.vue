<script setup lang="ts">
import { Globe, Search } from 'lucide-vue-next';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import { createOrbitTapTrigger } from '@/features/orbit/secretTrigger';
import Badge from './Badge.vue';

const tabStore = useTabStore();
const ui = useUiStore();
const tapBrand = createOrbitTapTrigger();
</script>

<template>
  <header
    class="flex h-[50px] shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--bg-0)] px-4"
  >
    <div class="flex min-w-0 max-w-[260px] items-center gap-2">
      <img
        v-if="tabStore.context.favIconUrl"
        :src="tabStore.context.favIconUrl"
        alt=""
        class="h-4 w-4 shrink-0"
      />
      <Globe v-else class="h-4 w-4 shrink-0 text-[var(--fg-3)]" />

      <span class="truncate font-mono-lex text-[13px] text-[var(--fg-1)]">
        {{ tabStore.context.hostname ?? 'Nova aba' }}
      </span>

      <Badge v-if="tabStore.context.isWordPress" variant="success">WP</Badge>
    </div>

    <div class="flex flex-1 items-center justify-end gap-3">
      <button
        type="button"
        class="flex h-9 w-full max-w-[320px] items-center justify-between gap-2 border-b border-[var(--line-strong)] bg-white/[0.02] px-2.5 text-[13px] text-[var(--fg-2)] transition-colors hover:border-[var(--lex-400)] hover:bg-white/[0.04] hover:text-[var(--fg-0)] cursor-pointer"
        @click="ui.openCommandPalette()"
      >
        <span class="flex items-center gap-2">
          <Search class="h-4 w-4 text-[var(--fg-3)]" />
          <span>Buscar ferramenta ou ação...</span>
        </span>
        <kbd class="font-mono-lex text-[11px] text-[var(--fg-3)]">Ctrl+K</kbd>
      </button>

      <span class="h-4 w-px bg-[var(--line)]" aria-hidden="true" />

      <span
        class="font-brand-lex select-none text-base font-bold tracking-[0.12em] uppercase text-[var(--fg-0)] cursor-default"
        @click="tapBrand()"
      >
        Lex
      </span>
    </div>
  </header>
</template>

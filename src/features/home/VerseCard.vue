<script setup lang="ts">
import { computed } from 'vue';
import { Copy, ExternalLink, Heart, RefreshCw, Bookmark } from 'lucide-vue-next';
import { useVerse } from './useVerse';
import { formatVerseForClipboard, getBibleChapterUrl } from './bible.api';
import { useFavoritesStore } from '@/stores/favorites';
import { useUiStore } from '@/stores/ui';
import IconButton from '@/components/ui/IconButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import BaseButton from '@/components/ui/BaseButton.vue';

const { verse, loading, error, loadVerse } = useVerse();
const favorites = useFavoritesStore();
const ui = useUiStore();

const isLiked = computed(() => (verse.value ? favorites.isFavorite(verse.value.id) : false));

async function copyVerse(): Promise<void> {
  if (!verse.value) return;
  try {
    await navigator.clipboard.writeText(formatVerseForClipboard(verse.value));
    ui.notify('copyContent');
  } catch {
    ui.notify('unexpectedError');
  }
}

function openChapter(): void {
  if (!verse.value) return;
  void chrome.tabs.create({ url: getBibleChapterUrl(verse.value), active: true });
}

async function toggleFavorite(): Promise<void> {
  if (!verse.value) return;
  await favorites.toggle(verse.value);
}
</script>

<template>
  <section aria-label="Versículo do dia" class="py-1">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2 font-mono-lex text-[11px] uppercase tracking-[0.14em]">
        <span v-if="verse && !loading" class="font-semibold text-[var(--lex-300)]">
          {{ verse.book }} {{ verse.verse }}
        </span>
        <span v-if="verse && !loading" class="text-[var(--fg-3)]">·</span>
        <span class="text-[var(--fg-3)]">Almeida ARA</span>
      </div>

      <div class="flex items-center gap-0.5">
        <IconButton
          label="Ver favoritos"
          variant="ghost"
          size="sm"
          :active="ui.favoritesOpen"
          @click="ui.favoritesOpen = true"
        >
          <Bookmark class="h-4 w-4" />
        </IconButton>
        <IconButton
          label="Novo versículo"
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="loadVerse(true)"
        >
          <RefreshCw class="h-4 w-4" :class="loading && 'animate-spin'" />
        </IconButton>
      </div>
    </div>

    <div class="mt-2.5 border-l-2 border-[var(--lex-400)] pl-4">
      <div v-if="loading" class="space-y-2.5 py-1">
        <Skeleton height="20px" width="92%" />
        <Skeleton height="20px" width="68%" />
      </div>

      <div v-else-if="error" class="flex items-center justify-between gap-3 py-1">
        <p class="text-sm text-[var(--fg-2)]">{{ error }}</p>
        <BaseButton size="sm" variant="ghost" @click="loadVerse(true)">Tentar novamente</BaseButton>
      </div>

      <blockquote v-else-if="verse" class="m-0">
        <p class="text-[19px] font-light leading-[1.55] tracking-[-0.01em] text-[var(--fg-0)]">
          “{{ verse.content }}”
        </p>
      </blockquote>

      <div v-if="verse && !loading" class="mt-3 flex items-center gap-4">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)] cursor-pointer"
          @click="copyVerse"
        >
          <Copy class="h-3.5 w-3.5" />
          Copiar
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)] cursor-pointer"
          @click="openChapter"
        >
          <ExternalLink class="h-3.5 w-3.5" />
          Ler capítulo
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
          :class="isLiked ? 'text-[var(--lex-300)]' : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'"
          @click="toggleFavorite"
        >
          <Heart class="h-3.5 w-3.5" :class="isLiked && 'fill-current'" />
          {{ isLiked ? 'Favoritado' : 'Favoritar' }}
        </button>
      </div>
    </div>
  </section>
</template>

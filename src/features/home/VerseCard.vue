<script setup lang="ts">
import { computed } from 'vue';
import { Copy, ExternalLink, Heart, RefreshCw, Bookmark } from 'lucide-vue-next';
import { useVerse } from './useVerse';
import { formatVerseForClipboard, getBibleChapterUrl } from './bible.api';
import { useFavoritesStore } from '@/stores/favorites';
import { useUiStore } from '@/stores/ui';
import BaseCard from '@/components/ui/BaseCard.vue';
import IconButton from '@/components/ui/IconButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import Badge from '@/components/ui/Badge.vue';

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
  <BaseCard padding="lg" class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <Badge variant="brand">Almeida · ARA</Badge>
        <span
          v-if="verse && !loading"
          class="font-mono-lex text-[13px] font-medium text-[var(--fg-2)]"
        >
          {{ verse.book }} {{ verse.verse }}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <IconButton
          label="Ver favoritos"
          variant="surface"
          size="sm"
          :active="ui.favoritesOpen"
          @click="ui.favoritesOpen = true"
        >
          <Bookmark class="h-[18px] w-[18px]" />
        </IconButton>
        <IconButton
          label="Novo versículo"
          variant="surface"
          size="sm"
          :disabled="loading"
          @click="loadVerse(true)"
        >
          <RefreshCw class="h-[18px] w-[18px]" :class="loading && 'animate-spin'" />
        </IconButton>
      </div>
    </div>

    <div class="min-h-[72px]">
      <div v-if="loading" class="space-y-3">
        <Skeleton height="18px" width="96%" />
        <Skeleton height="18px" width="80%" />
        <Skeleton height="16px" width="40%" />
      </div>

      <div v-else-if="error" class="flex flex-col items-start gap-3">
        <p class="text-sm text-[var(--fg-2)]">{{ error }}</p>
        <BaseButton size="sm" variant="secondary" @click="loadVerse(true)">
          Tentar novamente
        </BaseButton>
      </div>

      <blockquote v-else-if="verse" class="m-0">
        <p class="text-base leading-relaxed font-medium text-[var(--fg-0)]">
          “{{ verse.content }}”
        </p>
      </blockquote>
    </div>

    <div
      v-if="verse && !loading"
      class="flex items-center justify-between border-t border-[var(--line)] pt-4"
    >
      <div class="flex items-center gap-2">
        <BaseButton size="sm" variant="secondary" @click="copyVerse">
          <Copy class="h-4 w-4" />
          Copiar
        </BaseButton>
        <BaseButton size="sm" variant="ghost" @click="openChapter">
          <ExternalLink class="h-4 w-4" />
          Ler capítulo
        </BaseButton>
      </div>

      <IconButton
        :label="isLiked ? 'Remover dos favoritos' : 'Salvar nos favoritos'"
        :variant="isLiked ? 'primary' : 'surface'"
        size="sm"
        @click="toggleFavorite"
      >
        <Heart class="h-[18px] w-[18px]" :class="isLiked && 'fill-current'" />
      </IconButton>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { X, Trash2, Copy, Bookmark } from 'lucide-vue-next';
import { useFavoritesStore } from '@/stores/favorites';
import { useUiStore } from '@/stores/ui';
import { formatVerseForClipboard } from './bible.api';
import IconButton from '@/components/ui/IconButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Badge from '@/components/ui/Badge.vue';
import type { BibleVerse } from '@/types/models';

const favorites = useFavoritesStore();
const ui = useUiStore();

async function copyFavorite(verse: BibleVerse): Promise<void> {
  try {
    await navigator.clipboard.writeText(formatVerseForClipboard(verse));
    ui.notify('copyContent');
  } catch {
    ui.notify('unexpectedError');
  }
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="ui.favoritesOpen"
      class="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-[2px]"
      @click.self="ui.favoritesOpen = false"
    >
      <aside
        aria-label="Versículos favoritos"
        class="flex h-full w-96 flex-col border-l border-[var(--line-strong)] bg-[var(--bg-1)] shadow-2xl"
      >
        <header
          class="flex h-[60px] items-center justify-between border-b border-[var(--line)] px-5"
        >
          <div class="flex items-center gap-2.5">
            <Bookmark class="h-5 w-5 text-[var(--lex-300)]" />
            <h2 class="text-base font-semibold text-[var(--fg-0)]">Favoritos</h2>
            <Badge>{{ favorites.items.length }}</Badge>
          </div>
          <IconButton
            label="Fechar favoritos"
            variant="ghost"
            size="sm"
            @click="ui.favoritesOpen = false"
          >
            <X class="h-5 w-5" />
          </IconButton>
        </header>

        <div class="flex-1 space-y-3 overflow-y-auto p-4">
          <EmptyState
            v-if="favorites.items.length === 0"
            title="Nenhum versículo favorito ainda."
            description="Clique no coração no versículo do dia para guardar suas passagens preferidas."
          >
            <template #icon>
              <Bookmark class="h-6 w-6" />
            </template>
          </EmptyState>

          <article
            v-for="item in favorites.items"
            :key="item.id"
            class="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg-2)] p-4"
          >
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-mono-lex text-[13px] font-semibold text-[var(--lex-300)]">
                {{ item.book }} {{ item.verse }}
              </h3>
              <div class="flex items-center gap-1.5">
                <IconButton
                  label="Copiar versículo"
                  variant="ghost"
                  size="sm"
                  @click="copyFavorite(item)"
                >
                  <Copy class="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="Remover dos favoritos"
                  variant="danger"
                  size="sm"
                  @click="favorites.remove(item.id)"
                >
                  <Trash2 class="h-4 w-4" />
                </IconButton>
              </div>
            </div>
            <p class="mt-2 text-sm leading-relaxed text-[var(--fg-1)]">
              {{ item.content }}
            </p>
          </article>
        </div>
      </aside>
    </div>
  </Transition>
</template>

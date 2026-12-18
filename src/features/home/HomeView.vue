<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { Palette, ArrowLeftRight, PenTool, StickyNote } from 'lucide-vue-next';
import VerseCard from './VerseCard.vue';
import FavoritesDrawer from './FavoritesDrawer.vue';
import ActionCard from '@/components/ui/ActionCard.vue';
import { useVerse } from './useVerse';
import { useFavoritesStore } from '@/stores/favorites';
import { openExtensionPage } from '@/shared/chrome/tabs';

const router = useRouter();
const { loadVerse } = useVerse();
const favorites = useFavoritesStore();

onMounted(() => {
  void loadVerse();
  if (!favorites.loaded) {
    void favorites.load();
  }
});

function openNotes(): void {
  void openExtensionPage('notes.html');
}
</script>

<template>
  <div class="space-y-5">
    <VerseCard />

    <section aria-labelledby="quick-actions-heading" class="space-y-2.5">
      <h2
        id="quick-actions-heading"
        class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-3)]"
      >
        Atalhos rápidos
      </h2>

      <div class="draft-frame grid grid-cols-2">
        <div class="border-b border-r border-[var(--line)]">
          <ActionCard
            title="Design Mode"
            description="Edite textos diretamente na página ativa"
            @click="router.push('/tools')"
          >
            <template #icon>
              <PenTool class="h-5 w-5" />
            </template>
          </ActionCard>
        </div>

        <div class="border-b border-[var(--line)]">
          <ActionCard
            title="Color Picker"
            description="Seletor HSV com HEX, RGB e HSL"
            @click="router.push('/design')"
          >
            <template #icon>
              <Palette class="h-5 w-5" />
            </template>
          </ActionCard>
        </div>

        <div class="border-r border-[var(--line)]">
          <ActionCard
            title="Redirecionar 301"
            description="Crie redirects no Redirection WP"
            @click="router.push('/wordpress/redirection')"
          >
            <template #icon>
              <ArrowLeftRight class="h-5 w-5" />
            </template>
          </ActionCard>
        </div>

        <div>
          <ActionCard
            title="Lex Note"
            description="Abrir bloco de anotações em nova aba"
            @click="openNotes"
          >
            <template #icon>
              <StickyNote class="h-5 w-5" />
            </template>
          </ActionCard>
        </div>
      </div>
    </section>

    <FavoritesDrawer />
  </div>
</template>

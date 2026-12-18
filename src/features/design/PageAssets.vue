<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Check, Copy, Download, ExternalLink, Image as ImageIcon, RefreshCw } from 'lucide-vue-next';
import { extractPageAssets, type PageAssetsResult } from './pageAssets.service';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import IconButton from '@/components/ui/IconButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const loading = ref(false);
const filter = ref<'all' | 'svgs' | 'images'>('all');
const assets = ref<PageAssetsResult>({ svgs: [], images: [] });
const copiedId = ref<string | null>(null);

const showSvgs = computed(() => filter.value === 'all' || filter.value === 'svgs');
const showImages = computed(() => filter.value === 'all' || filter.value === 'images');
const totalCount = computed(() => assets.value.svgs.length + assets.value.images.length);

async function loadAssets(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) {
    assets.value = { svgs: [], images: [] };
    return;
  }
  loading.value = true;
  try {
    assets.value = await extractPageAssets(tabStore.context.tabId);
  } catch {
    assets.value = { svgs: [], images: [] };
  } finally {
    loading.value = false;
  }
}

async function copyText(id: string, value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    copiedId.value = id;
    ui.notify('copyContent');
    setTimeout(() => {
      if (copiedId.value === id) copiedId.value = null;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

function downloadSvg(id: string, markup: string): void {
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${id}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

onMounted(() => {
  void loadAssets();
});

watch(
  () => [tabStore.context.tabId, tabStore.context.url],
  () => {
    void loadAssets();
  },
);
</script>

<template>
  <div v-if="loading" class="draft-frame space-y-3 p-4">
    <Skeleton height="32px" />
    <div class="grid grid-cols-3 gap-2.5">
      <Skeleton v-for="n in 6" :key="n" height="84px" />
    </div>
  </div>

  <div v-else-if="!tabStore.context.isHttp" class="draft-frame">
    <EmptyState
      title="Página sem conteúdo web"
      description="Abra um site HTTP/HTTPS para listar e extrair SVGs inline e imagens."
    >
      <template #icon>
        <ImageIcon class="h-6 w-6" />
      </template>
    </EmptyState>
  </div>

  <div v-else class="draft-frame">
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2">
      <div class="flex items-center gap-1">
        <button
          v-for="tab in [
            { id: 'all', label: `Todos (${totalCount})` },
            { id: 'svgs', label: `SVGs (${assets.svgs.length})` },
            { id: 'images', label: `Imagens (${assets.images.length})` },
          ]"
          :key="tab.id"
          type="button"
          class="relative px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
          :class="
            filter === tab.id ? 'text-[var(--fg-0)]' : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
          "
          @click="filter = tab.id as 'all' | 'svgs' | 'images'"
        >
          {{ tab.label }}
          <span
            v-if="filter === tab.id"
            class="absolute bottom-0 left-2 right-2 h-[2px] bg-[var(--lex-400)]"
          />
        </button>
      </div>

      <IconButton label="Reescanear assets" variant="ghost" size="sm" @click="loadAssets">
        <RefreshCw class="h-4 w-4" />
      </IconButton>
    </div>

    <div v-if="totalCount === 0" class="py-12 text-center text-sm text-[var(--fg-3)]">
      Nenhum SVG ou imagem relevante encontrado nesta página.
    </div>

    <div v-else class="max-h-[340px] divide-y divide-[var(--line-subtle)] overflow-y-auto">
      <!-- SVGs -->
      <template v-if="showSvgs">
        <div
          v-for="svg in assets.svgs"
          :key="svg.id"
          class="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--line)] bg-white/[0.05] p-1.5">
              <img :src="svg.previewDataUrl" alt="SVG" class="max-h-full max-w-full object-contain" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-mono-lex text-xs font-semibold text-[var(--fg-0)]">
                  {{ svg.id }}.svg
                </span>
                <span class="font-mono-lex text-[10px] uppercase text-[var(--lex-400)]">SVG</span>
              </div>
              <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">
                {{ svg.width }} × {{ svg.height }}px
              </div>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="flex h-7 items-center gap-1 border border-[var(--line)] px-2 text-[11px] text-[var(--fg-2)] hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
              @click="copyText(svg.id, svg.markup)"
            >
              <Check v-if="copiedId === svg.id" class="h-3.5 w-3.5 text-[var(--ok)]" />
              <Copy v-else class="h-3.5 w-3.5" />
              {{ copiedId === svg.id ? 'Copiado' : 'Código' }}
            </button>
            <button
              type="button"
              title="Baixar .svg"
              class="flex h-7 w-7 items-center justify-center border border-[var(--line)] text-[var(--fg-2)] hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
              @click="downloadSvg(svg.id, svg.markup)"
            >
              <Download class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </template>

      <!-- Imagens -->
      <template v-if="showImages">
        <div
          v-for="img in assets.images"
          :key="img.id"
          class="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-[var(--line)] bg-white/[0.03]">
              <img :src="img.src" :alt="img.alt" class="h-full w-full object-cover" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate text-xs font-medium text-[var(--fg-0)]">
                  {{ img.alt || img.id }}
                </span>
                <span class="font-mono-lex shrink-0 text-[10px] uppercase text-[var(--fg-3)]">
                  {{ img.format }}
                </span>
              </div>
              <div class="font-mono-lex text-[11px] text-[var(--fg-3)]">
                {{ img.width }} × {{ img.height }}px
              </div>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="flex h-7 items-center gap-1 border border-[var(--line)] px-2 text-[11px] text-[var(--fg-2)] hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
              @click="copyText(img.id, img.src)"
            >
              <Check v-if="copiedId === img.id" class="h-3.5 w-3.5 text-[var(--ok)]" />
              <Copy v-else class="h-3.5 w-3.5" />
              {{ copiedId === img.id ? 'Copiado' : 'URL' }}
            </button>
            <a
              :href="img.src"
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir imagem em nova aba"
              class="flex h-7 w-7 items-center justify-center border border-[var(--line)] text-[var(--fg-2)] hover:border-[var(--line-strong)] hover:text-[var(--fg-0)]"
            >
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

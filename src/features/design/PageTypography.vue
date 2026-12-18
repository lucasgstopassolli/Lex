<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { Check, Copy, RefreshCw, Type } from 'lucide-vue-next';
import {
  buildTypographyCss,
  extractPageTypography,
  type PageTypographyReport,
  type TypographyEntry,
} from './pageTypography.service';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import IconButton from '@/components/ui/IconButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const loading = ref(false);
const report = ref<PageTypographyReport>({ families: [], scale: [] });
const copiedKey = ref<string | null>(null);

async function loadTypography(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) {
    report.value = { families: [], scale: [] };
    return;
  }
  loading.value = true;
  try {
    report.value = await extractPageTypography(tabStore.context.tabId);
  } catch {
    report.value = { families: [], scale: [] };
  } finally {
    loading.value = false;
  }
}

async function copyCss(entry: TypographyEntry): Promise<void> {
  const key = `${entry.tag}-${entry.fontSize}`;
  try {
    await navigator.clipboard.writeText(buildTypographyCss(entry));
    copiedKey.value = key;
    ui.notify('copyContent');
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

onMounted(() => {
  void loadTypography();
});

watch(
  () => [tabStore.context.tabId, tabStore.context.url],
  () => {
    void loadTypography();
  },
);
</script>

<template>
  <div v-if="loading" class="draft-frame space-y-2.5 p-4">
    <Skeleton height="36px" />
    <Skeleton v-for="n in 4" :key="n" height="44px" />
  </div>

  <div v-else-if="!tabStore.context.isHttp" class="draft-frame">
    <EmptyState
      title="Página sem conteúdo web"
      description="Abra um site HTTP/HTTPS para inspecionar fontes, pesos e escala tipográfica."
    >
      <template #icon>
        <Type class="h-6 w-6" />
      </template>
    </EmptyState>
  </div>

  <div v-else class="draft-frame">
    <!-- Famílias detectadas -->
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2.5">
      <div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
        <span class="font-mono-lex text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
          Fontes ({{ report.families.length }})
        </span>
        <span
          v-for="fam in report.families.slice(0, 4)"
          :key="fam.name"
          class="text-xs font-medium text-[var(--fg-0)]"
        >
          {{ fam.name }}
          <span class="font-mono-lex text-[10px] text-[var(--fg-3)]">
            ({{ fam.weights.join(', ') }})
          </span>
        </span>
      </div>

      <IconButton label="Reescanear tipografia" variant="ghost" size="sm" @click="loadTypography">
        <RefreshCw class="h-4 w-4" />
      </IconButton>
    </div>

    <div v-if="report.scale.length === 0" class="py-12 text-center text-sm text-[var(--fg-3)]">
      Nenhum texto visível detectado nesta página.
    </div>

    <div v-else class="max-h-[340px] divide-y divide-[var(--line-subtle)] overflow-y-auto">
      <div
        v-for="entry in report.scale"
        :key="`${entry.tag}-${entry.fontSize}-${entry.fontWeight}`"
        class="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.02]"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline gap-2.5">
            <span class="font-mono-lex w-16 shrink-0 text-[11px] font-semibold uppercase text-[var(--lex-400)]">
              {{ entry.label }}
            </span>
            <span class="truncate text-sm font-medium text-[var(--fg-0)]">
              {{ entry.sampleText }}
            </span>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-[74px] font-mono-lex text-[11px] text-[var(--fg-3)]">
            <span class="text-[var(--fg-2)]">{{ entry.fontFamily }}</span>
            <span>{{ entry.fontSize }}</span>
            <span>w{{ entry.fontWeight }}</span>
            <span>lh {{ entry.lineHeight }}</span>
          </div>
        </div>

        <button
          type="button"
          title="Copiar regras CSS"
          class="flex h-7 shrink-0 items-center gap-1.5 border border-[var(--line)] px-2.5 text-[11px] text-[var(--fg-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--fg-0)] cursor-pointer"
          @click="copyCss(entry)"
        >
          <Check
            v-if="copiedKey === `${entry.tag}-${entry.fontSize}`"
            class="h-3.5 w-3.5 text-[var(--ok)]"
          />
          <Copy v-else class="h-3.5 w-3.5" />
          {{ copiedKey === `${entry.tag}-${entry.fontSize}` ? 'Copiado' : 'CSS' }}
        </button>
      </div>
    </div>
  </div>
</template>

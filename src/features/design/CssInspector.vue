<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { Check, Copy, Crosshair, Square } from 'lucide-vue-next';
import {
  getCssInspectorStatus,
  startCssInspector,
  stopCssInspector,
  type InspectedElementSnapshot,
} from './cssInspector.service';
import { getStorageValue } from '@/shared/storage';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import BaseButton from '@/components/ui/BaseButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const active = ref(false);
const lastSnapshot = ref<InspectedElementSnapshot | null>(null);
const copied = ref(false);

async function syncState(): Promise<void> {
  try {
    lastSnapshot.value = await getStorageValue('lastInspectedCss');
  } catch {
    lastSnapshot.value = null;
  }

  if (!tabStore.context.isHttp || tabStore.context.tabId === null) {
    active.value = false;
    return;
  }
  active.value = await getCssInspectorStatus(tabStore.context.tabId);
}

async function toggleInspector(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) return;
  if (active.value) {
    await stopCssInspector(tabStore.context.tabId);
    active.value = false;
  } else {
    active.value = await startCssInspector(tabStore.context.tabId);
    if (active.value) {
      window.close();
    }
  }
}

async function copyLastSnippet(): Promise<void> {
  if (!lastSnapshot.value) return;
  try {
    await navigator.clipboard.writeText(lastSnapshot.value.cssSnippet);
    copied.value = true;
    ui.notify('copyContent');
    setTimeout(() => {
      copied.value = false;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

onMounted(() => {
  void syncState();
});

watch(
  () => [tabStore.context.tabId, tabStore.context.url],
  () => {
    void syncState();
  },
);
</script>

<template>
  <div v-if="!tabStore.context.isHttp" class="draft-frame">
    <EmptyState
      title="Página sem conteúdo web"
      description="Abra um site HTTP/HTTPS para inspecionar elementos e copiar o CSS resumido."
    >
      <template #icon>
        <Crosshair class="h-6 w-6" />
      </template>
    </EmptyState>
  </div>

  <div v-else class="draft-frame">
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3.5">
      <div>
        <div class="text-sm font-semibold text-[var(--fg-0)]">
          Inspetor visual de CSS na página
        </div>
        <p class="mt-0.5 text-xs text-[var(--fg-2)]">
          Passe o cursor sobre qualquer elemento para ver medidas, fonte e cores. Clique para copiar
          o CSS ou pressione <kbd class="font-mono-lex text-[var(--fg-1)]">ESC</kbd> para sair.
        </p>
      </div>

      <BaseButton
        size="sm"
        :variant="active ? 'danger' : 'primary'"
        class="shrink-0"
        @click="toggleInspector"
      >
        <Square v-if="active" class="h-3.5 w-3.5" />
        <Crosshair v-else class="h-3.5 w-3.5" />
        {{ active ? 'Desativar' : 'Inspecionar página' }}
      </BaseButton>
    </div>

    <div v-if="lastSnapshot" class="p-4">
      <div class="mb-2 flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-baseline gap-2">
          <span class="font-mono-lex text-[11px] uppercase tracking-[0.1em] text-[var(--fg-3)]">
            Último capturado
          </span>
          <span class="font-mono-lex truncate text-xs font-semibold text-[var(--lex-400)]">
            {{ lastSnapshot.selector }}
          </span>
          <span class="font-mono-lex text-[11px] text-[var(--fg-3)]">
            {{ lastSnapshot.width }}×{{ lastSnapshot.height }}px
          </span>
        </div>

        <button
          type="button"
          class="flex h-7 items-center gap-1.5 border border-[var(--line)] px-2.5 text-[11px] text-[var(--fg-1)] hover:border-[var(--line-strong)] cursor-pointer"
          @click="copyLastSnippet"
        >
          <Check v-if="copied" class="h-3.5 w-3.5 text-[var(--ok)]" />
          <Copy v-else class="h-3.5 w-3.5" />
          {{ copied ? 'Copiado' : 'Copiar CSS' }}
        </button>
      </div>

      <pre class="font-mono-lex max-h-[210px] overflow-auto border border-[var(--line)] bg-[#05070D] p-3 text-xs leading-relaxed text-[var(--fg-1)]">{{ lastSnapshot.cssSnippet }}</pre>
    </div>

    <div v-else class="px-4 py-10 text-center text-xs text-[var(--fg-3)]">
      Clique em <strong class="text-[var(--fg-1)]">Inspecionar página</strong> e selecione qualquer
      elemento no site para copiar e visualizar seu CSS aqui.
    </div>
  </div>
</template>

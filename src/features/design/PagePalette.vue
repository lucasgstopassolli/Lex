<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Copy, Check, RefreshCw, Palette, Code2 } from 'lucide-vue-next';
import {
  buildPaletteCssVariables,
  extractPagePalette,
  type PageColorRole,
  type PagePaletteColor,
} from './pagePalette.service';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import BaseButton from '@/components/ui/BaseButton.vue';
import IconButton from '@/components/ui/IconButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const loading = ref(false);
const colors = ref<PagePaletteColor[]>([]);
const copiedValue = ref<string | null>(null);
const copiedCss = ref(false);
const copiedAllHex = ref(false);

const ROLE_LABELS: Record<PageColorRole, string> = {
  background: 'Fundo',
  text: 'Texto',
  accent: 'Destaque',
  border: 'Borda',
  svg: 'SVG',
};

const topColors = computed(() => colors.value.slice(0, 5));

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${Math.max(topColors.value.length, 1)}, minmax(0, 1fr))`,
}));

function formatPercentage(pct: number): string {
  return pct > 0 ? `${pct}%` : '<1%';
}

function formatIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

async function loadPalette(): Promise<void> {
  if (!tabStore.context.isHttp || tabStore.context.tabId === null) {
    colors.value = [];
    return;
  }

  loading.value = true;
  try {
    colors.value = await extractPagePalette(tabStore.context.tabId);
  } catch {
    colors.value = [];
  } finally {
    loading.value = false;
  }
}

async function copyValue(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    copiedValue.value = value;
    ui.notify('copyContent');
    setTimeout(() => {
      if (copiedValue.value === value) copiedValue.value = null;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

async function copyCssVars(): Promise<void> {
  if (colors.value.length === 0) return;
  try {
    await navigator.clipboard.writeText(buildPaletteCssVariables(colors.value));
    copiedCss.value = true;
    ui.notify('copyContent');
    setTimeout(() => {
      copiedCss.value = false;
    }, 1500);
  } catch {
    ui.notify('unexpectedError');
  }
}

async function copyAllHexes(): Promise<void> {
  if (colors.value.length === 0) return;
  try {
    await navigator.clipboard.writeText(colors.value.map((c) => c.hex).join(', '));
    copiedAllHex.value = true;
    ui.notify('copyContent');
    setTimeout(() => {
      copiedAllHex.value = false;
    }, 1500);
  } catch {
    ui.notify('unexpectedError');
  }
}

onMounted(() => {
  void loadPalette();
});

watch(
  () => [tabStore.context.tabId, tabStore.context.url],
  () => {
    void loadPalette();
  },
);
</script>

<template>
  <div v-if="loading" class="draft-frame space-y-3 p-4">
    <div class="grid grid-cols-5 gap-2">
      <Skeleton v-for="n in 5" :key="n" height="112px" />
    </div>
    <div class="space-y-2 pt-2">
      <Skeleton v-for="n in 5" :key="`row-${n}`" height="36px" />
    </div>
  </div>

  <div v-else-if="!tabStore.context.isHttp" class="draft-frame">
    <EmptyState
      title="Página sem conteúdo web"
      description="Abra um site HTTP/HTTPS para extrair automaticamente as 5 cores principais da página."
    >
      <template #icon>
        <Palette class="h-6 w-6" />
      </template>
    </EmptyState>
  </div>

  <div v-else class="draft-frame">
    <!-- Cabeçalho e ações -->
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-2.5">
      <div class="flex min-w-0 items-baseline gap-2.5">
        <span class="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--fg-1)]">
          5 cores principais
        </span>
        <span
          v-if="tabStore.context.hostname"
          class="font-mono-lex truncate text-xs text-[var(--fg-3)]"
        >
          {{ tabStore.context.hostname }}
        </span>
        <span
          v-if="colors.length > 5"
          class="font-mono-lex shrink-0 text-[11px] text-[var(--fg-3)]"
        >
          · {{ colors.length }} distintas
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <BaseButton
          size="sm"
          variant="ghost"
          :disabled="colors.length === 0"
          @click="copyAllHexes"
        >
          <Check v-if="copiedAllHex" class="h-3.5 w-3.5 text-[var(--ok)]" />
          <Copy v-else class="h-3.5 w-3.5" />
          {{ copiedAllHex ? 'Copiado' : 'Copiar HEXs' }}
        </BaseButton>
        <BaseButton
          size="sm"
          variant="secondary"
          :disabled="colors.length === 0"
          @click="copyCssVars"
        >
          <Check v-if="copiedCss" class="h-3.5 w-3.5 text-[var(--ok)]" />
          <Code2 v-else class="h-3.5 w-3.5" />
          {{ copiedCss ? 'CSS copiado' : 'Copiar :root' }}
        </BaseButton>
        <IconButton
          label="Reescanear cores da página"
          variant="ghost"
          size="sm"
          @click="loadPalette"
        >
          <RefreshCw class="h-4 w-4" />
        </IconButton>
      </div>
    </div>

    <div v-if="colors.length === 0" class="py-12 text-center text-sm text-[var(--fg-3)]">
      Não foi possível detectar cores visíveis nesta página.
    </div>

    <template v-else>
      <!-- Faixa principal das 5 cores -->
      <div
        class="grid border-b border-[var(--line)] divide-x divide-[var(--line)]"
        :style="gridStyle"
      >
        <button
          v-for="item in topColors"
          :key="`hero-${item.hex}`"
          type="button"
          :title="`Clique para copiar ${item.hex}`"
          class="group relative flex h-32 flex-col justify-between p-3 text-left transition-opacity hover:opacity-92 cursor-pointer"
          :style="{
            backgroundColor: item.hex,
            color: item.isLight ? '#0B0E17' : '#F8FAFC',
          }"
          @click="copyValue(item.hex)"
        >
          <div class="flex items-center justify-between">
            <span class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.06em] opacity-75">
              {{ ROLE_LABELS[item.primaryRole] }}
            </span>
            <Check v-if="copiedValue === item.hex" class="h-3.5 w-3.5" />
            <Copy
              v-else
              class="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-80"
            />
          </div>

          <div>
            <div class="font-mono-lex text-sm font-bold tracking-tight">
              {{ item.hex }}
            </div>
            <div class="font-mono-lex text-[11px] opacity-75">
              {{ formatPercentage(item.percentage) }}
            </div>
          </div>
        </button>
      </div>

      <!-- Listagem completa de cores distintas -->
      <div class="max-h-[250px] divide-y divide-[var(--line-subtle)] overflow-y-auto">
        <div
          v-for="(item, idx) in colors"
          :key="item.hex"
          class="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
        >
          <div class="flex min-w-0 items-center gap-3">
            <span class="font-mono-lex w-5 text-[11px] text-[var(--fg-3)]">
              {{ formatIndex(idx) }}
            </span>
            <span
              class="h-6 w-6 shrink-0 border border-[var(--line-strong)]"
              :style="{ backgroundColor: item.hex }"
            />
            <button
              type="button"
              :title="`Copiar ${item.hex}`"
              class="font-mono-lex text-sm font-semibold text-[var(--fg-0)] hover:text-[var(--lex-400)] transition-colors cursor-pointer"
              @click="copyValue(item.hex)"
            >
              {{ item.hex }}
            </button>
            <span class="truncate text-xs text-[var(--fg-2)]">{{ item.name }}</span>
          </div>

          <div class="flex shrink-0 items-center gap-4">
            <button
              type="button"
              :title="`Copiar ${item.rgb}`"
              class="font-mono-lex hidden sm:inline text-xs text-[var(--fg-3)] hover:text-[var(--fg-1)] transition-colors cursor-pointer"
              @click="copyValue(item.rgb)"
            >
              {{ copiedValue === item.rgb ? 'RGB copiado' : item.rgb }}
            </button>

            <div class="flex w-20 items-center gap-2">
              <div class="h-[2px] flex-1 bg-[var(--line)]">
                <div
                  class="h-full bg-[var(--fg-1)]"
                  :style="{ width: `${Math.max(item.percentage, 2)}%` }"
                />
              </div>
              <span class="font-mono-lex w-8 text-right text-[11px] text-[var(--fg-2)]">
                {{ formatPercentage(item.percentage) }}
              </span>
            </div>

            <button
              type="button"
              :aria-label="`Copiar ${item.hex}`"
              class="flex h-7 w-7 items-center justify-center text-[var(--fg-2)] hover:text-[var(--fg-0)] transition-colors cursor-pointer"
              @click="copyValue(item.hex)"
            >
              <Check v-if="copiedValue === item.hex" class="h-3.5 w-3.5 text-[var(--ok)]" />
              <Copy v-else class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

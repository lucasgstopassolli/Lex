<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  RefreshCw,
  Download,
  CheckCircle2,
  HelpCircle,
  ChevronDown,
  ShieldCheck,
  Sparkles,
} from 'lucide-vue-next';
import { useTabStore } from '@/stores/tab';
import { useSettingsStore } from '@/stores/settings';
import { useUiStore } from '@/stores/ui';
import { WORDPRESS_LATEST_ZIP_URL } from './wp.service';
import BaseButton from '@/components/ui/BaseButton.vue';
import Badge from '@/components/ui/Badge.vue';

const tabStore = useTabStore();
const settings = useSettingsStore();
const ui = useUiStore();

const detailsOpen = ref(true);

const checks = computed(() => [
  {
    key: 'meta',
    label: 'Meta Tag Generator',
    hint: '<meta name="generator" content="WordPress...">',
    ok: Boolean(tabStore.context.wpDetection?.meta),
  },
  {
    key: 'api',
    label: 'Link REST API',
    hint: '<link rel="https://api.w.org/">',
    ok: Boolean(tabStore.context.wpDetection?.api),
  },
  {
    key: 'dir',
    label: 'Diretórios WP',
    hint: 'Assets em /wp-content/ ou /wp-includes/',
    ok: Boolean(tabStore.context.wpDetection?.dir),
  },
]);

const isOriginAuthorized = computed(() => {
  if (settings.enableAllWpAdmin) return true;
  if (!tabStore.context.origin) return false;
  return settings.authorizedWpOrigins.includes(tabStore.context.origin);
});

async function authorizeCurrentSite(): Promise<void> {
  if (!tabStore.context.origin) return;
  const granted = await settings.authorizeOrigin(tabStore.context.origin);
  ui.notify(granted ? 'permissionGranted' : 'permissionDenied');
}

function downloadLatestWp(): void {
  ui.notify('downloadWordpress');
  void chrome.tabs.create({ url: WORDPRESS_LATEST_ZIP_URL, active: false });
}
</script>

<template>
  <div class="draft-frame">
    <!-- Cabeçalho do detector -->
    <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] p-3.5">
      <div class="space-y-1">
        <div class="flex items-center gap-3">
          <h2 class="text-base font-semibold text-[var(--fg-0)]">Detector WordPress</h2>
          <Badge
            :variant="
              tabStore.context.detectingWp
                ? 'neutral'
                : tabStore.context.isWordPress
                  ? 'success'
                  : 'danger'
            "
          >
            {{
              tabStore.context.detectingWp
                ? 'Analisando...'
                : tabStore.context.isWordPress
                  ? 'Detectado'
                  : 'Não detectado'
            }}
          </Badge>
        </div>
        <p class="font-mono-lex text-[13px] text-[var(--fg-2)]">
          {{ tabStore.context.hostname ?? 'Aba sem domínio HTTP/HTTPS' }}
        </p>
      </div>

      <BaseButton
        variant="secondary"
        :loading="tabStore.context.detectingWp"
        :disabled="!tabStore.context.isHttp"
        @click="tabStore.runWordPressDetection()"
      >
        <RefreshCw v-if="!tabStore.context.detectingWp" class="h-4 w-4" />
        Recarregar
      </BaseButton>
    </div>

    <!-- Inspeção em 3 camadas (linhas simples, sem caixas) -->
    <div class="border-b border-[var(--line)] px-3.5 py-2.5">
      <button
        type="button"
        class="flex w-full items-center justify-between py-1 font-mono-lex text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-3)] hover:text-[var(--fg-1)] cursor-pointer"
        @click="detailsOpen = !detailsOpen"
      >
        <span>Inspeção em 3 camadas</span>
        <ChevronDown class="h-4 w-4 transition-transform" :class="detailsOpen && 'rotate-180'" />
      </button>

      <div v-if="detailsOpen" class="mt-2 divide-y divide-[var(--line-subtle)]">
        <div
          v-for="item in checks"
          :key="item.key"
          class="flex items-center justify-between py-2.5"
        >
          <div class="min-w-0">
            <div class="text-sm font-semibold text-[var(--fg-0)]">{{ item.label }}</div>
            <div class="truncate font-mono-lex text-xs text-[var(--fg-3)]">{{ item.hint }}</div>
          </div>
          <CheckCircle2 v-if="item.ok" class="h-5 w-5 shrink-0 text-[var(--ok)]" />
          <HelpCircle v-else class="h-5 w-5 shrink-0 text-[var(--fg-3)]" />
        </div>
      </div>
    </div>

    <!-- Rodapé em 2 colunas divididas por linha vertical -->
    <div class="grid grid-cols-2 divide-x divide-[var(--line)]">
      <div class="flex flex-col justify-between gap-3 p-3.5">
        <div>
          <div class="flex items-center gap-2 text-sm font-semibold text-[var(--fg-0)]">
            <Sparkles class="h-4 w-4 text-[var(--lex-300)]" />
            Tool Island no wp-admin
          </div>
          <p class="mt-1 text-[13px] text-[var(--fg-2)]">
            Barra flutuante em <code class="font-mono-lex">edit.php</code> com ações em massa.
          </p>
        </div>

        <div v-if="isOriginAuthorized" class="flex items-center gap-2 text-sm text-[var(--ok)]">
          <ShieldCheck class="h-4 w-4" />
          <span>Ativo para este site</span>
        </div>
        <BaseButton
          v-else
          variant="secondary"
          :disabled="!tabStore.context.origin"
          @click="authorizeCurrentSite"
        >
          Ativar neste site
        </BaseButton>
      </div>

      <div class="flex flex-col justify-between gap-3 p-3.5">
        <div>
          <div class="flex items-center gap-2 text-sm font-semibold text-[var(--fg-0)]">
            <Download class="h-4 w-4 text-[var(--lex-300)]" />
            WordPress Oficial
          </div>
          <p class="mt-1 text-[13px] text-[var(--fg-2)]">
            Pacote <code class="font-mono-lex">latest.zip</code> direto do wordpress.org.
          </p>
        </div>

        <BaseButton variant="primary" @click="downloadLatestWp">
          <Download class="h-4 w-4" />
          Baixar latest.zip
        </BaseButton>
      </div>
    </div>
  </div>
</template>

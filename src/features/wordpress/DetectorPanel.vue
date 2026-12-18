<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  RefreshCw,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Info,
  HelpCircle,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Search,
  Trash2,
  ArrowUpCircle,
} from 'lucide-vue-next';
import { useTabStore } from '@/stores/tab';
import { useSettingsStore } from '@/stores/settings';
import { useUiStore } from '@/stores/ui';
import { ensureSlash, getWordPressBaseUrl, parseHttpUrl } from '@/shared/url';
import { sendRuntimeMessage } from '@/shared/chrome/messaging';
import { WORDPRESS_LATEST_ZIP_URL } from './wp.service';
import { fetchInstalledPlugins, type InstalledPlugin } from './installedPlugins.service';
import {
  evaluateSiteHealth,
  fetchAdminAboutVersion,
  fetchHomeDiagnostics,
  fetchPublicFallbackVersion,
  parseWpVersionFromAdminHtml,
  type HomeDiagnostics,
  type SiteHealthReport,
  type WordPressVersionInfo,
} from './siteHealth.service';
import {
  clearCustomLoginUrl,
  discoverWpAdminOrLoginUrl,
  getSavedCustomLoginUrl,
  saveCustomLoginUrl,
  type LoginDiscoverySource,
} from './wpLoginDiscovery.service';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import IconButton from '@/components/ui/IconButton.vue';
import SwitchToggle from '@/components/ui/SwitchToggle.vue';
import Badge from '@/components/ui/Badge.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const settings = useSettingsStore();
const ui = useUiStore();

type PanelMode = 'idle' | 'loading' | 'not-wp' | 'unauthenticated' | 'ready' | 'error';
type PluginFilter = 'all' | 'active' | 'inactive' | 'updates';

const mode = ref<PanelMode>('idle');
const errorMessage = ref('');
const plugins = ref<InstalledPlugin[]>([]);
const publicSlugs = ref<string[]>([]);
const homeDiag = ref<HomeDiagnostics | null>(null);
const wpVersion = ref<WordPressVersionInfo>({
  current: null,
  latest: null,
  updateAvailable: false,
  exposedInMeta: false,
});

const searchQuery = ref('');
const activeFilter = ref<PluginFilter>('all');
const busyPluginFile = ref<string | null>(null);
const confirmDeleteFile = ref<string | null>(null);
const findingsOpen = ref(true);
const techDetailsOpen = ref(false);
const discoveringAdmin = ref(false);
const showCustomLoginForm = ref(false);
const customLoginInput = ref('');
const savedCustomLogin = ref<string | null>(null);

const parsedTabUrl = computed(() => parseHttpUrl(tabStore.context.url));
const wpBase = computed(() => tabStore.context.wpBaseUrl || getWordPressBaseUrl(parsedTabUrl.value));
const wpBaseDisplay = computed(() => {
  const parsed = parseHttpUrl(wpBase.value);
  if (!parsed) return tabStore.context.hostname ?? '';
  return parsed.pathname === '/' ? parsed.hostname : `${parsed.hostname}${parsed.pathname}`;
});

const isToolIslandEnabled = computed(() => settings.enableAllWpAdmin);

const healthReport = computed<SiteHealthReport>(() =>
  evaluateSiteHealth({
    isHttps: homeDiag.value ? homeDiag.value.isHttps : parsedTabUrl.value?.protocol === 'https:',
    wpVersion: wpVersion.value,
    plugins: plugins.value,
    authenticated: mode.value === 'ready',
  }),
);

const filteredPlugins = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return plugins.value.filter((p) => {
    if (activeFilter.value === 'active' && !p.active) return false;
    if (activeFilter.value === 'inactive' && p.active) return false;
    if (activeFilter.value === 'updates' && !p.hasUpdate) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.version.toLowerCase().includes(q)
    );
  });
});

const checks = computed(() => [
  {
    key: 'meta',
    label: 'Meta Tag Generator (Home)',
    hint: '<meta name="generator" content="WordPress...">',
    ok: homeDiag.value ? homeDiag.value.meta : Boolean(tabStore.context.wpDetection?.meta),
  },
  {
    key: 'api',
    label: 'Link REST API (Home)',
    hint: '<link rel="https://api.w.org/">',
    ok: homeDiag.value ? homeDiag.value.api : Boolean(tabStore.context.wpDetection?.api),
  },
  {
    key: 'dir',
    label: 'Diretórios WP (Home)',
    hint: 'Assets em /wp-content/ ou /wp-includes/',
    ok: homeDiag.value ? homeDiag.value.dir : Boolean(tabStore.context.wpDetection?.dir),
  },
]);

function criticalityBadgeVariant(level: SiteHealthReport['level']): 'success' | 'warning' | 'danger' {
  if (level === 'healthy') return 'success';
  if (level === 'warning') return 'warning';
  return 'danger';
}

async function loadOverview(): Promise<void> {
  if (tabStore.context.detectingWp) {
    mode.value = 'loading';
    return;
  }

  const url = parsedTabUrl.value;
  if (!url || !tabStore.context.isWordPress || tabStore.context.tabId === null) {
    mode.value = 'not-wp';
    plugins.value = [];
    publicSlugs.value = [];
    return;
  }

  mode.value = 'loading';
  errorMessage.value = '';
  homeDiag.value = null;
  showCustomLoginForm.value = false;
  savedCustomLogin.value = await getSavedCustomLoginUrl(wpBase.value);

  // Always diagnose from the real WordPress Home URL (never from wp-admin or inner pages)
  const [homeResult, pluginsResult] = await Promise.all([
    fetchHomeDiagnostics(wpBase.value),
    fetchInstalledPlugins(wpBase.value),
  ]);

  homeDiag.value = homeResult;
  publicSlugs.value = homeResult?.publicPluginSlugs ?? [];

  let detectedCurrent: string | null = homeResult?.version ?? null;
  let detectedLatest: string | null = null;
  let updateAvailable = false;

  if (pluginsResult.status === 'ok') {
    plugins.value = pluginsResult.plugins;
    if (pluginsResult.rawHtml) {
      const adminVer = parseWpVersionFromAdminHtml(pluginsResult.rawHtml);
      detectedCurrent = adminVer.current ?? detectedCurrent;
      detectedLatest = adminVer.latest;
      updateAvailable = adminVer.updateAvailable;
    }

    // Fallback when logged in and plugins.php hides footer/ver: fetch wp-admin/about.php
    if (!detectedCurrent) {
      detectedCurrent = await fetchAdminAboutVersion(wpBase.value);
    }

    wpVersion.value = {
      current: detectedCurrent,
      latest: detectedLatest,
      updateAvailable,
      exposedInMeta: homeResult?.exposedInMeta ?? false,
    };
    mode.value = 'ready';
  } else {
    // Not logged in (or error): try public /feed/ and /readme.html if version still unknown
    if (!detectedCurrent) {
      detectedCurrent = await fetchPublicFallbackVersion(wpBase.value);
    }

    wpVersion.value = {
      current: detectedCurrent,
      latest: null,
      updateAvailable: false,
      exposedInMeta: homeResult?.exposedInMeta ?? false,
    };
    plugins.value = [];

    if (pluginsResult.status === 'unauthenticated') {
      mode.value = 'unauthenticated';
    } else {
      errorMessage.value = pluginsResult.message;
      mode.value = 'error';
    }
  }
}

async function enableToolIsland(): Promise<void> {
  await settings.setEnableAllWpAdmin(true);
}

async function handleReloadAll(): Promise<void> {
  await tabStore.runWordPressDetection();
  await loadOverview();
}

async function handleTogglePlugin(plugin: InstalledPlugin): Promise<void> {
  busyPluginFile.value = plugin.pluginFile;
  try {
    const res = await sendRuntimeMessage({ type: 'TOGGLE_WP_PLUGIN', plugin });
    if (!res.ok) {
      ui.notify('pluginActionError');
      return;
    }
    ui.notify(plugin.active ? 'pluginDeactivated' : 'pluginActivated');
    await loadOverview();
  } finally {
    busyPluginFile.value = null;
  }
}

async function handleDeletePlugin(plugin: InstalledPlugin): Promise<void> {
  busyPluginFile.value = plugin.pluginFile;
  try {
    const res = await sendRuntimeMessage({ type: 'DELETE_WP_PLUGIN', plugin });
    confirmDeleteFile.value = null;
    if (!res.ok) {
      ui.notify('pluginActionError');
      return;
    }
    ui.notify('pluginDeleted');
    await loadOverview();
  } finally {
    busyPluginFile.value = null;
  }
}

function openExternal(url: string): void {
  void chrome.tabs.create({ url, active: true });
}

const SOURCE_LABELS: Record<LoginDiscoverySource, string> = {
  saved: 'URL de login salva para este site',
  default: 'wp-admin padrão',
  redirect: 'URL de login descoberta via redirecionamento',
  'home-html': 'URL de login encontrada no HTML da home',
  'page-html': 'URL de login encontrada na página atual',
  robots: 'Possível URL encontrada no robots.txt',
  'not-found': '',
};

async function openWpAdmin(subpath = 'plugins.php'): Promise<void> {
  if (!wpBase.value) return;

  // When already authenticated, open wp-admin directly
  if (mode.value === 'ready') {
    openExternal(`${ensureSlash(wpBase.value)}wp-admin/${subpath}`);
    return;
  }

  discoveringAdmin.value = true;
  try {
    const result = await discoverWpAdminOrLoginUrl(wpBase.value, tabStore.context.tabId, subpath);
    if (result.url) {
      if (result.source !== 'default') {
        savedCustomLogin.value = await getSavedCustomLoginUrl(wpBase.value);
        ui.pushToast({
          variant: 'info',
          title: 'Login localizado',
          message: SOURCE_LABELS[result.source],
          durationMs: 2800,
        });
      }
      openExternal(result.url);
    } else {
      showCustomLoginForm.value = true;
      customLoginInput.value = '';
    }
  } finally {
    discoveringAdmin.value = false;
  }
}

async function handleSaveCustomLogin(): Promise<void> {
  if (!wpBase.value) return;
  const saved = await saveCustomLoginUrl(wpBase.value, customLoginInput.value);
  if (!saved) {
    ui.notify('invalidUrl');
    return;
  }
  savedCustomLogin.value = saved;
  showCustomLoginForm.value = false;
  ui.pushToast({
    variant: 'success',
    title: 'URL de login salva',
    message: 'O Lex lembrará automaticamente deste endereço.',
    durationMs: 2400,
  });
  openExternal(saved);
}

async function handleClearCustomLogin(): Promise<void> {
  if (!wpBase.value) return;
  await clearCustomLoginUrl(wpBase.value);
  savedCustomLogin.value = null;
}

function downloadLatestWp(): void {
  ui.notify('downloadWordpress');
  void chrome.tabs.create({ url: WORDPRESS_LATEST_ZIP_URL, active: false });
}

onMounted(() => {
  void loadOverview();
});

watch(
  () => [tabStore.context.detectingWp, tabStore.context.isWordPress, tabStore.context.url],
  () => {
    void loadOverview();
  },
);
</script>

<template>
  <div class="space-y-5">
    <!-- Loading -->
    <div v-if="mode === 'loading'" class="draft-frame space-y-3 p-4">
      <Skeleton height="56px" />
      <Skeleton height="96px" />
      <Skeleton height="120px" />
    </div>

    <!-- Não é WordPress -->
    <div v-else-if="mode === 'not-wp'" class="draft-frame">
      <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] p-4">
        <div class="space-y-1">
          <div class="flex items-center gap-3">
            <h2 class="text-base font-semibold text-[var(--fg-0)]">Detector WordPress</h2>
            <Badge variant="danger">Não detectado</Badge>
          </div>
          <p class="font-mono-lex text-[13px] text-[var(--fg-2)]">
            {{ tabStore.context.hostname ?? 'Aba sem domínio HTTP/HTTPS' }}
          </p>
        </div>
        <BaseButton
          variant="secondary"
          size="sm"
          :disabled="!tabStore.context.isHttp"
          @click="handleReloadAll"
        >
          <RefreshCw class="h-4 w-4" />
          Recarregar
        </BaseButton>
      </div>

      <div class="flex items-center justify-between gap-4 p-4">
        <p class="text-[13px] text-[var(--fg-2)]">
          Abra um site WordPress para visualizar a saúde do ambiente e gerenciar plugins instalados.
        </p>
        <BaseButton size="sm" @click="downloadLatestWp">
          <Download class="h-4 w-4" />
          Baixar latest.zip
        </BaseButton>
      </div>
    </div>

    <!-- É WordPress: Painel completo de Saúde + Gerenciamento -->
    <template v-else>
      <!-- Bloco 1: Métricas de Saúde & Criticidade (3 colunas em linhas) -->
      <div class="draft-frame">
        <div class="grid grid-cols-3 divide-x divide-[var(--line)] border-b border-[var(--line)]">
          <!-- Criticidade -->
          <div class="p-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono-lex text-[11px] uppercase tracking-[0.12em] text-[var(--fg-3)]">
                Criticidade
              </span>
              <Badge :variant="criticalityBadgeVariant(healthReport.level)">
                {{ healthReport.label }}
              </Badge>
            </div>
            <div class="mt-1.5 flex items-baseline gap-1.5">
              <span class="font-mono-lex text-3xl font-light text-[var(--fg-0)]">
                {{ healthReport.score }}
              </span>
              <span class="font-mono-lex text-xs text-[var(--fg-3)]">/100</span>
            </div>
            <p class="mt-1 text-xs text-[var(--fg-2)]">
              {{
                healthReport.level === 'critical'
                  ? 'Ação imediata recomendada'
                  : healthReport.level === 'warning'
                    ? 'Pontos de melhoria encontrados'
                    : 'Ambiente em dia'
              }}
            </p>
          </div>

          <!-- WordPress Core -->
          <div class="p-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono-lex text-[11px] uppercase tracking-[0.12em] text-[var(--fg-3)]">
                WordPress
              </span>
              <Badge :variant="wpVersion.updateAvailable ? 'danger' : 'success'">
                {{ wpVersion.updateAvailable ? 'Desatualizado' : 'Core' }}
              </Badge>
            </div>
            <div class="mt-1.5 font-mono-lex text-3xl font-light text-[var(--fg-0)]">
              {{ wpVersion.current ?? '—' }}
            </div>
            <p class="mt-1 text-xs text-[var(--fg-2)]">
              <button
                v-if="wpVersion.updateAvailable"
                type="button"
                class="text-[var(--warn)] underline-offset-2 hover:underline cursor-pointer"
                @click="openWpAdmin('update-core.php')"
              >
                Atualizar para {{ wpVersion.latest ?? 'nova versão' }} →
              </button>
              <span v-else class="truncate block" :title="wpBaseDisplay">
                {{ wpBaseDisplay }}
              </span>
            </p>
          </div>

          <!-- Plugins -->
          <div class="p-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono-lex text-[11px] uppercase tracking-[0.12em] text-[var(--fg-3)]">
                Plugins
              </span>
              <IconButton label="Atualizar análise" variant="ghost" size="sm" @click="handleReloadAll">
                <RefreshCw class="h-4 w-4" />
              </IconButton>
            </div>
            <div class="mt-1.5 flex items-baseline gap-2">
              <span class="font-mono-lex text-3xl font-light text-[var(--fg-0)]">
                {{ mode === 'ready' ? healthReport.stats.totalPlugins : publicSlugs.length }}
              </span>
              <span class="text-xs text-[var(--fg-3)]">
                {{ mode === 'ready' ? 'instalados' : 'públicos' }}
              </span>
            </div>
            <p class="mt-1 font-mono-lex text-xs text-[var(--fg-2)]">
              <template v-if="mode === 'ready'">
                {{ healthReport.stats.activePlugins }} ativos ·
                <span :class="healthReport.stats.outdatedPlugins > 0 && 'text-[var(--warn)]'">
                  {{ healthReport.stats.outdatedPlugins }} pendentes
                </span>
              </template>
              <template v-else>Faça login no wp-admin</template>
            </p>
          </div>
        </div>

        <!-- Diagnóstico / Alertas de Criticidade -->
        <div class="px-3.5 py-2.5">
          <button
            type="button"
            class="flex w-full items-center justify-between py-1 font-mono-lex text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-3)] hover:text-[var(--fg-1)] cursor-pointer"
            @click="findingsOpen = !findingsOpen"
          >
            <span>
              Diagnóstico da home ({{ healthReport.findings.length }})
              <span v-if="homeDiag" class="ml-1.5 font-normal normal-case tracking-normal text-[var(--fg-3)]">
                · {{ wpBaseDisplay }}
              </span>
            </span>
            <ChevronDown class="h-4 w-4 transition-transform" :class="findingsOpen && 'rotate-180'" />
          </button>

          <div v-if="findingsOpen" class="mt-1.5 divide-y divide-[var(--line-subtle)]">
            <div
              v-for="item in healthReport.findings"
              :key="item.id"
              class="flex items-start gap-2.5 py-2"
            >
              <AlertOctagon
                v-if="item.severity === 'critical'"
                class="mt-0.5 h-4 w-4 shrink-0 text-[var(--err)]"
              />
              <AlertTriangle
                v-else-if="item.severity === 'warning'"
                class="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn)]"
              />
              <CheckCircle2
                v-else-if="item.severity === 'ok'"
                class="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]"
              />
              <Info v-else class="mt-0.5 h-4 w-4 shrink-0 text-[var(--info)]" />

              <div class="min-w-0 flex-1">
                <span class="text-[13px] font-semibold text-[var(--fg-0)]">{{ item.title }}</span>
                <span class="ml-2 text-xs text-[var(--fg-2)]">{{ item.detail }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bloco 2: Gerenciamento de Plugins Instalados -->
      <div class="draft-frame">
        <!-- Não autenticado no wp-admin -->
        <div v-if="mode === 'unauthenticated' || mode === 'error'" class="divide-y divide-[var(--line)]">
          <div class="flex items-center justify-between gap-4 p-4">
            <div>
              <h3 class="text-sm font-semibold text-[var(--fg-0)]">
                {{
                  mode === 'error'
                    ? 'Erro ao consultar wp-admin'
                    : 'Sessão administrativa necessária'
                }}
              </h3>
              <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
                {{
                  mode === 'error'
                    ? errorMessage
                    : 'Faça login como administrador no wp-admin para listar todos os plugins, versões e gerenciá-los aqui.'
                }}
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <BaseButton
                size="sm"
                variant="secondary"
                :loading="discoveringAdmin"
                @click="openWpAdmin('plugins.php')"
              >
                <ExternalLink v-if="!discoveringAdmin" class="h-4 w-4" />
                {{ savedCustomLogin ? 'Abrir login salvo' : 'Abrir wp-admin' }}
              </BaseButton>
              <IconButton
                v-if="savedCustomLogin"
                label="Esquecer URL de login salva"
                variant="ghost"
                size="sm"
                @click="handleClearCustomLogin"
              >
                <Trash2 class="h-4 w-4" />
              </IconButton>
            </div>
          </div>

          <div v-if="showCustomLoginForm" class="space-y-2.5 bg-white/[0.02] p-4">
            <p class="text-xs text-[var(--fg-2)]">
              O <code class="font-mono-lex">/wp-admin</code> está oculto e nenhuma referência pública
              foi encontrada. Informe o caminho ou URL de login uma vez para o Lex lembrar:
            </p>
            <div class="flex items-end gap-2.5">
              <BaseInput
                v-model="customLoginInput"
                aria-label="URL customizada de login"
                placeholder="ex: /acesso ou https://site.com/meu-login"
                mono
                @keyup.enter="handleSaveCustomLogin"
              />
              <BaseButton size="lg" @click="handleSaveCustomLogin">Salvar e abrir</BaseButton>
            </div>
          </div>

          <div v-if="publicSlugs.length > 0" class="p-4">
            <div class="mb-2 font-mono-lex text-[11px] uppercase tracking-[0.12em] text-[var(--fg-3)]">
              Plugins detectados no HTML público ({{ publicSlugs.length }})
            </div>
            <div class="flex flex-wrap gap-x-4 gap-y-1.5 font-mono-lex text-xs text-[var(--fg-1)]">
              <span v-for="slug in publicSlugs" :key="slug">{{ slug }}</span>
            </div>
          </div>
        </div>

        <!-- Autenticado: Gerenciador completo -->
        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-3.5">
            <div class="flex items-center gap-1">
              <button
                v-for="tab in [
                  { id: 'all', label: `Todos (${healthReport.stats.totalPlugins})` },
                  { id: 'active', label: `Ativos (${healthReport.stats.activePlugins})` },
                  { id: 'inactive', label: `Inativos (${healthReport.stats.inactivePlugins})` },
                  { id: 'updates', label: `Atualizações (${healthReport.stats.outdatedPlugins})` },
                ]"
                :key="tab.id"
                type="button"
                class="relative px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                :class="
                  activeFilter === tab.id
                    ? 'text-[var(--fg-0)]'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg-0)]'
                "
                @click="activeFilter = tab.id as PluginFilter"
              >
                {{ tab.label }}
                <span
                  v-if="activeFilter === tab.id"
                  class="absolute bottom-0 left-2 right-2 h-[2px] bg-[var(--lex-400)]"
                />
              </button>
            </div>

            <div class="flex items-center gap-2">
              <div class="w-48">
                <BaseInput
                  v-model="searchQuery"
                  aria-label="Filtrar plugins instalados"
                  placeholder="Filtrar plugins..."
                >
                  <template #prefix>
                    <Search class="h-3.5 w-3.5" />
                  </template>
                </BaseInput>
              </div>
              <IconButton
                label="Abrir página de plugins no wp-admin"
                variant="ghost"
                size="sm"
                @click="openWpAdmin('plugins.php')"
              >
                <ExternalLink class="h-4 w-4" />
              </IconButton>
            </div>
          </div>

          <div class="max-h-[260px] divide-y divide-[var(--line-subtle)] overflow-y-auto">
            <div
              v-if="filteredPlugins.length === 0"
              class="py-8 text-center text-sm text-[var(--fg-3)]"
            >
              Nenhum plugin corresponde a este filtro.
            </div>

            <div
              v-for="plugin in filteredPlugins"
              :key="plugin.pluginFile"
              class="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
            >
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="truncate text-sm font-semibold text-[var(--fg-0)]">
                    {{ plugin.name }}
                  </span>
                  <span class="font-mono-lex text-xs text-[var(--fg-3)]">
                    v{{ plugin.version }}
                  </span>
                  <span
                    v-if="plugin.hasUpdate"
                    class="font-mono-lex text-xs font-semibold text-[var(--warn)]"
                  >
                    → {{ plugin.newVersion ? `v${plugin.newVersion}` : 'atualização' }}
                  </span>
                </div>
                <p v-if="plugin.description" class="truncate text-xs text-[var(--fg-2)]">
                  {{ plugin.description }}
                </p>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                <template v-if="confirmDeleteFile === plugin.pluginFile">
                  <BaseButton
                    size="sm"
                    variant="secondary"
                    :disabled="busyPluginFile === plugin.pluginFile"
                    @click="confirmDeleteFile = null"
                  >
                    Cancelar
                  </BaseButton>
                  <BaseButton
                    size="sm"
                    variant="danger"
                    :loading="busyPluginFile === plugin.pluginFile"
                    @click="handleDeletePlugin(plugin)"
                  >
                    Excluir
                  </BaseButton>
                </template>

                <template v-else>
                  <IconButton
                    v-if="plugin.hasUpdate && plugin.updateUrl"
                    label="Atualizar plugin no wp-admin"
                    variant="surface"
                    size="sm"
                    @click="openExternal(plugin.updateUrl)"
                  >
                    <ArrowUpCircle class="h-4 w-4 text-[var(--warn)]" />
                  </IconButton>

                  <IconButton
                    v-if="!plugin.active && plugin.deleteUrl"
                    label="Excluir plugin inativo"
                    variant="danger"
                    size="sm"
                    :disabled="busyPluginFile !== null"
                    @click="confirmDeleteFile = plugin.pluginFile"
                  >
                    <Trash2 class="h-4 w-4" />
                  </IconButton>

                  <SwitchToggle
                    :model-value="plugin.active"
                    :disabled="
                      busyPluginFile !== null ||
                        (plugin.active ? !plugin.deactivateUrl : !plugin.activateUrl)
                    "
                    :label="plugin.active ? `Desativar ${plugin.name}` : `Ativar ${plugin.name}`"
                    @update:model-value="handleTogglePlugin(plugin)"
                  />
                </template>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- Bloco 3: Utilitários WP + Inspeção técnica colapsável -->
      <div class="draft-frame">
        <div class="grid grid-cols-2 divide-x divide-[var(--line)] border-b border-[var(--line)]">
          <div class="flex items-center justify-between gap-3 p-3.5">
            <div class="min-w-0">
              <div class="flex items-center gap-2 text-sm font-semibold text-[var(--fg-0)]">
                <Sparkles class="h-4 w-4 text-[var(--lex-300)]" />
                Tool Island
              </div>
              <p class="truncate text-xs text-[var(--fg-2)]">Ações em massa no edit.php</p>
            </div>
            <span v-if="isToolIslandEnabled" class="flex items-center gap-1 text-xs text-[var(--ok)]">
              <ShieldCheck class="h-4 w-4" />
              Ativo
            </span>
            <BaseButton v-else size="sm" variant="secondary" @click="enableToolIsland">
              Ativar
            </BaseButton>
          </div>

          <div class="flex items-center justify-between gap-3 p-3.5">
            <div class="min-w-0">
              <div class="flex items-center gap-2 text-sm font-semibold text-[var(--fg-0)]">
                <Download class="h-4 w-4 text-[var(--lex-300)]" />
                WordPress Oficial
              </div>
              <p class="truncate text-xs text-[var(--fg-2)]">Pacote latest.zip</p>
            </div>
            <BaseButton size="sm" variant="secondary" @click="downloadLatestWp">Baixar</BaseButton>
          </div>
        </div>

        <div class="px-3.5 py-2">
          <button
            type="button"
            class="flex w-full items-center justify-between py-1 font-mono-lex text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-3)] hover:text-[var(--fg-1)] cursor-pointer"
            @click="techDetailsOpen = !techDetailsOpen"
          >
            <span>Inspeção técnica do detector (3 camadas)</span>
            <ChevronDown class="h-4 w-4 transition-transform" :class="techDetailsOpen && 'rotate-180'" />
          </button>

          <div v-if="techDetailsOpen" class="mt-1 divide-y divide-[var(--line-subtle)]">
            <div
              v-for="item in checks"
              :key="item.key"
              class="flex items-center justify-between py-2"
            >
              <div>
                <span class="text-xs font-semibold text-[var(--fg-0)]">{{ item.label }}</span>
                <span class="ml-2 font-mono-lex text-[11px] text-[var(--fg-3)]">{{ item.hint }}</span>
              </div>
              <CheckCircle2 v-if="item.ok" class="h-4 w-4 text-[var(--ok)]" />
              <HelpCircle v-else class="h-4 w-4 text-[var(--fg-3)]" />
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

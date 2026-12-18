<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { ArrowLeftRight, AlertTriangle, Globe, ShieldAlert } from 'lucide-vue-next';
import { useTabStore } from '@/stores/tab';
import { useSettingsStore } from '@/stores/settings';
import { useUiStore } from '@/stores/ui';
import { ensureSlash, getPathRelativeToWpBase, getWordPressBaseUrl, parseHttpUrl } from '@/shared/url';
import { hasHostPermission } from '@/shared/chrome/permissions';
import { checkRedirectionPluginActive, createWordPressRedirect } from './redirection.service';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const tabStore = useTabStore();
const settings = useSettingsStore();
const ui = useUiStore();

type RedirectState = 'loading' | 'not-wp' | 'needs-permission' | 'plugin-missing' | 'ready';

const state = ref<RedirectState>('loading');
const domain = ref('');
const fullUrl = ref('');
const inputUrl = ref('');
const outputUrl = ref('/');
const submitting = ref(false);

async function checkStatus(): Promise<void> {
  if (tabStore.context.detectingWp) {
    state.value = 'loading';
    return;
  }

  const parsed = parseHttpUrl(tabStore.context.url);
  if (!parsed || !tabStore.context.isWordPress) {
    state.value = 'not-wp';
    return;
  }

  const wpBase = tabStore.context.wpBaseUrl || getWordPressBaseUrl(parsed);
  domain.value = wpBase;
  fullUrl.value = ensureSlash(parsed.href);
  inputUrl.value = getPathRelativeToWpBase(parsed, wpBase);
  if (!outputUrl.value) outputUrl.value = '/';

  const permitted = await hasHostPermission(parsed.origin);
  if (!permitted) {
    state.value = 'needs-permission';
    return;
  }

  state.value = 'loading';
  const active = await checkRedirectionPluginActive(wpBase);
  state.value = active ? 'ready' : 'plugin-missing';
}

async function authorizeAndCheck(): Promise<void> {
  if (!tabStore.context.origin) return;
  const granted = await settings.authorizeOrigin(tabStore.context.origin);
  if (granted) {
    ui.notify('permissionGranted');
    await checkStatus();
  } else {
    ui.notify('permissionDenied');
  }
}

async function handleSubmit(): Promise<void> {
  if (!inputUrl.value.trim() || !outputUrl.value.trim()) {
    ui.notify('fillBothRedirectFields');
    return;
  }

  submitting.value = true;
  const dismiss = ui.notify('waitRedirect');
  try {
    const res = await createWordPressRedirect(
      inputUrl.value.trim(),
      outputUrl.value.trim(),
      domain.value,
    );
    dismiss();
    if (res.ok) {
      ui.notify('redirectSuccess');
    } else {
      ui.notify(res.errorKey);
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void checkStatus();
});

watch(
  () => [tabStore.context.detectingWp, tabStore.context.isWordPress, tabStore.context.url],
  () => {
    void checkStatus();
  },
);
</script>

<template>
  <div v-if="state === 'loading'" class="space-y-4">
    <Skeleton height="48px" />
    <Skeleton height="140px" />
  </div>

  <EmptyState
    v-else-if="state === 'not-wp'"
    title="Site WordPress não detectado"
    description="Abra uma página de um site WordPress para criar redirecionamentos 301 automaticamente."
  >
    <template #icon>
      <Globe class="h-6 w-6" />
    </template>
  </EmptyState>

  <EmptyState
    v-else-if="state === 'needs-permission'"
    title="Autorize acesso a este site"
    description="Para verificar se o plugin Redirection está ativo no wp-admin com sua sessão, autorize o acesso a este domínio."
  >
    <template #icon>
      <ShieldAlert class="h-6 w-6 text-[var(--warn)]" />
    </template>
    <template #action>
      <BaseButton @click="authorizeAndCheck">Autorizar {{ tabStore.context.hostname }}</BaseButton>
    </template>
  </EmptyState>

  <EmptyState
    v-else-if="state === 'plugin-missing'"
    title="Plugin Redirection não encontrado"
    description="Verifique se o plugin Redirection está instalado, ativo e se você está logado no wp-admin."
  >
    <template #icon>
      <AlertTriangle class="h-6 w-6 text-[var(--warn)]" />
    </template>
    <template #action>
      <BaseButton variant="secondary" @click="checkStatus">Verificar novamente</BaseButton>
    </template>
  </EmptyState>

  <BaseCard v-else padding="lg">
    <form class="space-y-4" @submit.prevent="handleSubmit">
      <div class="grid grid-cols-2 gap-4">
        <BaseInput :model-value="domain" label="Domínio WordPress" mono readonly />
        <BaseInput :model-value="fullUrl" label="URL atual" mono readonly />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <BaseInput v-model="inputUrl" label="Origem (slug)" placeholder="/pagina-antiga/" mono />
        <BaseInput v-model="outputUrl" label="Destino (301)" placeholder="/pagina-nova/" mono />
      </div>

      <div class="flex items-center justify-between border-t border-[var(--line)] pt-4">
        <span class="font-mono-lex text-xs text-[var(--fg-3)]">
          HTTP 301 · Exact query · Case &amp; trailing slash
        </span>
        <BaseButton type="submit" size="lg" :loading="submitting">
          <ArrowLeftRight v-if="!submitting" class="h-4 w-4" />
          Criar Redirect 301
        </BaseButton>
      </div>
    </form>
  </BaseCard>
</template>

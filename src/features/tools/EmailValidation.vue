<script setup lang="ts">
import { computed, ref } from 'vue';
import { Copy, Check, MailCheck } from 'lucide-vue-next';
import { buildEmailValidationSnippet } from './lib/emailSnippet';
import { BLOCKED_FREE_EMAIL_DOMAINS } from '@/data/validation';
import { useUiStore } from '@/stores/ui';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseButton from '@/components/ui/BaseButton.vue';

const ui = useUiStore();
const fieldName = ref('');
const copied = ref(false);

const previewSnippet = computed(() =>
  fieldName.value.trim() ? buildEmailValidationSnippet(fieldName.value) : '',
);

async function copySnippet(): Promise<void> {
  const snippet = buildEmailValidationSnippet(fieldName.value);
  if (!snippet) {
    ui.notify('fillSelectorField');
    return;
  }

  try {
    await navigator.clipboard.writeText(snippet);
    copied.value = true;
    ui.notify('copyContentMask');
    setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    ui.notify('codeCopyError');
  }
}
</script>

<template>
  <BaseCard padding="md" class="space-y-4">
    <div class="flex items-start gap-3.5">
      <div
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg-1)] text-[var(--lex-300)]"
      >
        <MailCheck class="h-5 w-5" />
      </div>
      <div>
        <h2 class="text-base font-semibold text-[var(--fg-0)]">Validação de E-mail Corporativo</h2>
        <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
          Gera um script minificado que bloqueia {{ BLOCKED_FREE_EMAIL_DOMAINS.length }} provedores
          gratuitos usando a Constraint Validation API nativa.
        </p>
      </div>
    </div>

    <div class="flex items-end gap-3">
      <BaseInput
        v-model="fieldName"
        label="Atributo name do input"
        placeholder="ex: email"
        mono
        @keyup.enter="copySnippet"
      />
      <BaseButton size="lg" class="shrink-0" @click="copySnippet">
        <Check v-if="copied" class="h-4 w-4" />
        <Copy v-else class="h-4 w-4" />
        {{ copied ? 'Copiado' : 'Copiar script' }}
      </BaseButton>
    </div>

    <div
      v-if="previewSnippet"
      class="rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg-1)] p-3.5"
    >
      <div class="mb-1.5 flex items-center justify-between text-xs text-[var(--fg-3)]">
        <span class="font-mono-lex">Prévia do snippet</span>
        <span>Cole antes do &lt;/body&gt;</span>
      </div>
      <pre
        class="m-0 max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono-lex text-xs text-[var(--lex-200)]"
      >{{ previewSnippet }}</pre>
    </div>
  </BaseCard>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { PenTool } from 'lucide-vue-next';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { applyDesignMode } from './designMode.service';
import { useTabStore } from '@/stores/tab';
import { useUiStore } from '@/stores/ui';
import SwitchToggle from '@/components/ui/SwitchToggle.vue';
import Badge from '@/components/ui/Badge.vue';

const tabStore = useTabStore();
const ui = useUiStore();

const enabled = ref(false);
const busy = ref(false);

onMounted(async () => {
  enabled.value = await getStorageValue('designModeEnabled');
});

async function onToggle(nextValue: boolean): Promise<void> {
  if (!tabStore.context.isHttp) {
    ui.notify('domainNotAvailable');
    return;
  }

  busy.value = true;
  try {
    const applied = await applyDesignMode(nextValue);
    if (!applied) {
      ui.notify('noActiveTab');
      return;
    }
    enabled.value = nextValue;
    await setStorageValue('designModeEnabled', nextValue);
    ui.notify(nextValue ? 'designModeActive' : 'designModeInactive');
  } catch {
    ui.notify('unexpectedError');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="p-4 transition-colors" :class="enabled && 'bg-[#525bff0d]'">
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-start gap-3.5">
        <PenTool class="mt-0.5 h-5 w-5 shrink-0 text-[var(--lex-300)]" />
        <div>
          <div class="flex items-center gap-3">
            <h2 class="text-base font-semibold text-[var(--fg-0)]">Design Mode</h2>
            <Badge :variant="enabled ? 'brand' : 'neutral'">
              {{ enabled ? 'ATIVO' : 'INATIVO' }}
            </Badge>
          </div>
          <p class="mt-1 text-[13px] text-[var(--fg-2)]">
            {{
              enabled
                ? 'Edição de página ATIVADA — clique em qualquer texto para editar.'
                : 'Edição de página desativada — ative para testar títulos e textos ao vivo.'
            }}
          </p>
        </div>
      </div>

      <SwitchToggle
        :model-value="enabled"
        :disabled="busy || !tabStore.context.isHttp"
        label="Alternar Design Mode"
        @update:model-value="onToggle"
      />
    </div>
  </section>
</template>

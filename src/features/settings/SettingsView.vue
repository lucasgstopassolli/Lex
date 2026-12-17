<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Download, Upload, Trash2, ShieldCheck, Globe } from 'lucide-vue-next';
import { useSettingsStore } from '@/stores/settings';
import { useNotesStore } from '@/stores/notes';
import { useFavoritesStore } from '@/stores/favorites';
import { useUiStore } from '@/stores/ui';
import { clearAllStorage } from '@/shared/storage';
import BaseCard from '@/components/ui/BaseCard.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import IconButton from '@/components/ui/IconButton.vue';
import SwitchToggle from '@/components/ui/SwitchToggle.vue';

const settings = useSettingsStore();
const notesStore = useNotesStore();
const favoritesStore = useFavoritesStore();
const ui = useUiStore();

const fileInputRef = ref<HTMLInputElement | null>(null);
const confirmingClear = ref(false);

onMounted(async () => {
  if (!settings.loaded) await settings.load();
  if (!notesStore.loaded) await notesStore.load();
});

async function toggleAllWpAdmin(next: boolean): Promise<void> {
  const ok = await settings.setEnableAllWpAdmin(next);
  if (!ok) {
    ui.notify('permissionDenied');
  } else if (next) {
    ui.notify('permissionGranted');
  }
}

function handleExportNotes(): void {
  const json = notesStore.exportJson();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lex-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  ui.notify('notesExported');
}

function triggerImport(): void {
  fileInputRef.value?.click();
}

async function handleImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    await notesStore.importJson(text);
    ui.notify('notesImported');
  } catch {
    ui.notify('notesImportError');
  } finally {
    input.value = '';
  }
}

async function handleClearStorage(): Promise<void> {
  await clearAllStorage();
  await Promise.all([notesStore.load(), favoritesStore.load(), settings.load()]);
  confirmingClear.value = false;
  ui.notify('storageCleared');
}
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">Configurações</h1>
      <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
        Backup de notas, permissões do WordPress e dados locais
      </p>
    </div>

    <BaseCard padding="md">
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-semibold text-[var(--fg-0)]">Backup de Notas (JSON)</h2>
          <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
            {{ notesStore.items.length }} nota(s) armazenada(s) em
            <code class="font-mono-lex">chrome.storage.local</code>.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <BaseButton variant="secondary" @click="handleExportNotes">
            <Download class="h-4 w-4" />
            Exportar
          </BaseButton>
          <BaseButton variant="secondary" @click="triggerImport">
            <Upload class="h-4 w-4" />
            Importar
          </BaseButton>
          <input
            ref="fileInputRef"
            type="file"
            accept="application/json"
            class="hidden"
            @change="handleImportFile"
          />
        </div>
      </div>
    </BaseCard>

    <BaseCard padding="md" class="space-y-4">
      <div class="flex items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <ShieldCheck class="h-5 w-5 text-[var(--lex-300)]" />
            <h2 class="text-base font-semibold text-[var(--fg-0)]">
              Tool Island em todos os wp-admin
            </h2>
          </div>
          <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
            Solicita permissão opcional global para ativar o Tool Island automaticamente em qualquer
            <code class="font-mono-lex">wp-admin/edit.php</code>.
          </p>
        </div>

        <SwitchToggle
          :model-value="settings.enableAllWpAdmin"
          label="Ativar Tool Island em todos os wp-admin"
          @update:model-value="toggleAllWpAdmin"
        />
      </div>

      <div
        v-if="settings.authorizedWpOrigins.length > 0"
        class="space-y-2 border-t border-[var(--line)] pt-3.5"
      >
        <span class="text-[13px] font-medium text-[var(--fg-2)]">
          Sites autorizados individualmente
        </span>
        <div
          v-for="origin in settings.authorizedWpOrigins"
          :key="origin"
          class="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg-1)] px-3.5 py-2"
        >
          <div class="flex items-center gap-2.5 font-mono-lex text-[13px] text-[var(--fg-1)]">
            <Globe class="h-4 w-4 text-[var(--lex-300)]" />
            <span>{{ origin }}</span>
          </div>
          <IconButton
            label="Revogar acesso do site"
            variant="danger"
            size="sm"
            @click="settings.revokeOrigin(origin)"
          >
            <Trash2 class="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </BaseCard>

    <BaseCard padding="md" class="border-[#fb718533]">
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-semibold text-[var(--fg-0)]">Limpar dados locais</h2>
          <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
            Remove favoritos, notas e preferências salvos nesta extensão.
          </p>
        </div>

        <div v-if="confirmingClear" class="flex items-center gap-2.5">
          <BaseButton variant="secondary" @click="confirmingClear = false">Cancelar</BaseButton>
          <BaseButton variant="danger" @click="handleClearStorage">Confirmar limpeza</BaseButton>
        </div>
        <BaseButton v-else variant="danger" @click="confirmingClear = true">
          <Trash2 class="h-4 w-4" />
          Limpar tudo
        </BaseButton>
      </div>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft,
  Check,
  Copy,
  CopyPlus,
  Download,
  FileCode2,
  Hash,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import { createOrbitTapTrigger } from '@/features/orbit/secretTrigger';
import { useNotesStore } from '@/stores/notes';
import { useUiStore } from '@/stores/ui';
import {
  formatNoteDate,
  getNoteMetrics,
  normalizeTags,
  noteToMarkdown,
} from '@/features/notes/notes.repo';
import { stripHtml } from '@/shared/sanitize';
import type { NoteItem } from '@/types/models';
import RichEditor from '@/features/notes/RichEditor.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import IconButton from '@/components/ui/IconButton.vue';
import ToastHost from '@/components/ui/ToastHost.vue';

const notesStore = useNotesStore();
const ui = useUiStore();
const tapEmblem = createOrbitTapTrigger();

const selectedId = ref<string | null>(null);
const draftTitle = ref('');
const draftContent = ref('');
const draftTags = ref<string[]>([]);
const draftPinned = ref(false);
const newTagInput = ref('');
const isCreatingNew = ref(false);
const sidebarCollapsed = ref(false);
const deleteCandidate = ref<NoteItem | null>(null);
const autosaveStatus = ref<'idle' | 'saving' | 'saved'>('idle');
const lastSavedTime = ref('');
const copiedPlain = ref(false);
const searchInputRef = ref<HTMLInputElement | null>(null);
const titleInputRef = ref<HTMLInputElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
let suppressWatch = false;

const activeNote = computed(() =>
  selectedId.value ? notesStore.items.find((n) => n.id === selectedId.value) ?? null : null,
);

const showEditor = computed(() => isCreatingNew.value || activeNote.value !== null);
const metrics = computed(() => getNoteMetrics(draftContent.value));

function formatNowTime(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function selectNote(note: NoteItem): void {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  suppressWatch = true;
  isCreatingNew.value = false;
  selectedId.value = note.id;
  draftTitle.value = note.title;
  draftContent.value = note.content;
  draftTags.value = [...(note.tags ?? [])];
  draftPinned.value = Boolean(note.pinned);
  newTagInput.value = '';
  autosaveStatus.value = 'idle';
  void nextTick(() => {
    suppressWatch = false;
  });
}

function startNewNote(): void {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  suppressWatch = true;
  isCreatingNew.value = true;
  selectedId.value = null;
  draftTitle.value = '';
  draftContent.value = '';
  draftTags.value = [];
  draftPinned.value = false;
  newTagInput.value = '';
  autosaveStatus.value = 'idle';
  void nextTick(() => {
    suppressWatch = false;
    titleInputRef.value?.focus();
  });
}

async function saveCurrent(silent = false): Promise<void> {
  const titleToSave = draftTitle.value.trim() || (draftContent.value.trim() ? 'Sem título' : '');
  if (!titleToSave) {
    if (!silent) ui.notify('fillTitle');
    return;
  }

  autosaveStatus.value = 'saving';
  const saved = await notesStore.save(
    {
      title: titleToSave,
      content: draftContent.value,
      pinned: draftPinned.value,
      tags: draftTags.value,
    },
    selectedId.value,
  );
  selectedId.value = saved.id;
  if (!draftTitle.value.trim()) {
    suppressWatch = true;
    draftTitle.value = saved.title;
    await nextTick();
    suppressWatch = false;
  }
  isCreatingNew.value = false;
  autosaveStatus.value = 'saved';
  lastSavedTime.value = formatNowTime();

  if (!silent) {
    ui.pushToast({
      variant: 'success',
      title: 'Nota salva',
      message: 'Alterações gravadas com segurança.',
      durationMs: 1600,
    });
  }
}

watch(
  [draftTitle, draftContent, draftTags, draftPinned],
  () => {
    if (suppressWatch || !showEditor.value) return;
    if (!draftTitle.value.trim() && !stripHtml(draftContent.value).trim()) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      void saveCurrent(true);
    }, 800);
  },
  { deep: true },
);

function addTag(): void {
  const cleaned = newTagInput.value.trim().toLowerCase().replace(/^#+/, '');
  if (!cleaned) return;
  draftTags.value = normalizeTags([...draftTags.value, cleaned]);
  newTagInput.value = '';
}

function removeTag(tag: string): void {
  draftTags.value = draftTags.value.filter((t) => t !== tag);
}

async function toggleActivePin(): Promise<void> {
  if (selectedId.value) {
    await notesStore.togglePin(selectedId.value);
    const updated = notesStore.items.find((n) => n.id === selectedId.value);
    if (updated) {
      suppressWatch = true;
      draftPinned.value = Boolean(updated.pinned);
      await nextTick();
      suppressWatch = false;
    }
  } else {
    draftPinned.value = !draftPinned.value;
  }
}

async function toggleSidebarPin(note: NoteItem): Promise<void> {
  await notesStore.togglePin(note.id);
  if (selectedId.value === note.id) {
    const updated = notesStore.items.find((n) => n.id === note.id);
    if (updated) {
      suppressWatch = true;
      draftPinned.value = Boolean(updated.pinned);
      await nextTick();
      suppressWatch = false;
    }
  }
}

async function duplicateNote(id: string): Promise<void> {
  const duplicated = await notesStore.duplicate(id);
  if (duplicated) {
    selectNote(duplicated);
    ui.pushToast({
      variant: 'success',
      title: 'Nota duplicada',
      message: duplicated.title,
      durationMs: 1800,
    });
  }
}

async function copyActivePlainText(): Promise<void> {
  const text = `${draftTitle.value}\n\n${stripHtml(draftContent.value)}`.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copiedPlain.value = true;
    ui.notify('copyContent');
    setTimeout(() => {
      copiedPlain.value = false;
    }, 1400);
  } catch {
    ui.notify('unexpectedError');
  }
}

function exportActiveMarkdown(): void {
  const md = noteToMarkdown({
    title: draftTitle.value || 'sem-titulo',
    content: draftContent.value,
    tags: draftTags.value,
  });
  const slug = (draftTitle.value || 'nota')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug || 'nota'}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportBackupJson(): void {
  const json = notesStore.exportJson();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lex-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function triggerImportJson(): void {
  fileInputRef.value?.click();
}

async function onImportFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const raw = await file.text();
    await notesStore.importJson(raw);
    if (notesStore.items[0] && !selectedId.value) {
      selectNote(notesStore.items[0]);
    }
    ui.pushToast({
      variant: 'success',
      title: 'Backup importado',
      message: `${notesStore.items.length} notas disponíveis.`,
      durationMs: 2200,
    });
  } catch {
    ui.pushToast({
      variant: 'error',
      title: 'Arquivo inválido',
      message: 'Selecione um backup JSON válido do Lex Note.',
      durationMs: 2600,
    });
  } finally {
    input.value = '';
  }
}

async function confirmDelete(): Promise<void> {
  if (!deleteCandidate.value) return;
  const id = deleteCandidate.value.id;
  await notesStore.remove(id);
  deleteCandidate.value = null;

  if (selectedId.value === id) {
    if (notesStore.items[0]) {
      selectNote(notesStore.items[0]);
    } else {
      selectedId.value = null;
      isCreatingNew.value = false;
      draftTitle.value = '';
      draftContent.value = '';
      draftTags.value = [];
      draftPinned.value = false;
    }
  }
}

async function closeToHome(): Promise<void> {
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    if (draftTitle.value.trim() || stripHtml(draftContent.value).trim()) {
      await saveCurrent(true);
    }
  }
  suppressWatch = true;
  selectedId.value = null;
  isCreatingNew.value = false;
  draftTitle.value = '';
  draftContent.value = '';
  draftTags.value = [];
  draftPinned.value = false;
  newTagInput.value = '';
  autosaveStatus.value = 'idle';
  await nextTick();
  suppressWatch = false;
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (deleteCandidate.value) {
      event.preventDefault();
      deleteCandidate.value = null;
      return;
    }
    if (showEditor.value) {
      event.preventDefault();
      void closeToHome();
    }
    return;
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (showEditor.value) void saveCurrent(false);
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    sidebarCollapsed.value = false;
    void nextTick(() => searchInputRef.value?.focus());
  } else if (event.altKey && event.key.toLowerCase() === 'n') {
    event.preventDefault();
    startNewNote();
  }
}

onMounted(async () => {
  // Enforce single Lex Note tab per browser session even if opened/duplicated manually
  try {
    const currentTab = await chrome.tabs.getCurrent();
    const notesUrl = chrome.runtime.getURL('notes.html');
    const openNotesTabs = await chrome.tabs.query({ url: [notesUrl, `${notesUrl}*`] });
    const existingOther = openNotesTabs.find(
      (t) =>
        t.id !== undefined &&
        currentTab?.id !== undefined &&
        t.id !== currentTab.id &&
        t.url === currentTab.url,
    );
    if (existingOther && existingOther.id !== undefined) {
      if (existingOther.windowId !== undefined && chrome.windows?.update) {
        await chrome.windows.update(existingOther.windowId, { focused: true }).catch(() => undefined);
      }
      await chrome.tabs.update(existingOther.id, { active: true });
      if (currentTab?.id !== undefined) {
        await chrome.tabs.remove(currentTab.id);
      }
      return;
    }
  } catch {
    // Ignore when chrome.tabs is unavailable
  }

  await notesStore.load();
  if (notesStore.items.length > 0 && notesStore.items[0]) {
    selectNote(notesStore.items[0]);
  }
  window.addEventListener('keydown', onGlobalKeydown);
});

onBeforeUnmount(() => {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  window.removeEventListener('keydown', onGlobalKeydown);
});
</script>

<template>
  <div class="flex h-screen flex-col overflow-hidden bg-[var(--bg-0)] text-[var(--fg-0)]">
    <!-- Cabeçalho superior enxuto -->
    <header
      class="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--bg-0)] px-5"
    >
      <div class="flex items-center gap-3">
        <IconButton
          :label="sidebarCollapsed ? 'Mostrar barra lateral' : 'Modo foco (ocultar barra lateral)'"
          variant="ghost"
          size="sm"
          @click="sidebarCollapsed = !sidebarCollapsed"
        >
          <PanelLeftOpen v-if="sidebarCollapsed" class="h-4 w-4" />
          <PanelLeftClose v-else class="h-4 w-4" />
        </IconButton>

        <button
          type="button"
          title="Voltar para tela principal (ESC)"
          class="flex items-center gap-2.5 transition-opacity hover:opacity-85 cursor-pointer"
          @click="closeToHome"
        >
          <img :src="whiteHoleUrl" alt="Lex" class="h-7 w-7 opacity-90" />
          <span class="font-brand-lex text-base font-bold uppercase tracking-[0.12em] text-[var(--fg-0)]">
            Lex
          </span>
          <span class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--lex-300)]">
            Note
          </span>
          <span class="font-mono-lex ml-1 text-[11px] text-[var(--fg-3)]">
            · {{ notesStore.items.length }}
            {{ notesStore.items.length === 1 ? 'nota' : 'notas' }}
          </span>
        </button>
      </div>

      <div class="flex items-center gap-2.5">
        <span v-if="autosaveStatus === 'saving'" class="font-mono-lex text-[11px] text-[var(--fg-3)]">
          Salvando...
        </span>
        <span
          v-else-if="autosaveStatus === 'saved'"
          class="font-mono-lex text-[11px] text-[var(--ok)]"
        >
          Salvo {{ lastSavedTime }}
        </span>

        <input
          ref="fileInputRef"
          type="file"
          accept="application/json,.json"
          class="hidden"
          @change="onImportFileChange"
        />

        <BaseButton size="sm" variant="ghost" title="Importar backup JSON" @click="triggerImportJson">
          <Upload class="h-3.5 w-3.5" />
          Importar
        </BaseButton>
        <BaseButton
          size="sm"
          variant="ghost"
          :disabled="notesStore.items.length === 0"
          title="Exportar todas as notas em JSON"
          @click="exportBackupJson"
        >
          <Download class="h-3.5 w-3.5" />
          Backup
        </BaseButton>
        <BaseButton size="sm" title="Nova nota (Alt+N)" @click="startNewNote">
          <Plus class="h-4 w-4" />
          Nova nota
        </BaseButton>
      </div>
    </header>

    <!-- Workspace principal em tela cheia com linhas arquiteturais -->
    <main class="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 p-5">
      <div
        class="draft-frame grid min-h-0 flex-1 divide-x divide-[var(--line)]"
        :class="sidebarCollapsed ? 'grid-cols-1' : 'grid-cols-[310px_1fr]'"
      >
        <!-- Barra lateral de notas -->
        <aside v-if="!sidebarCollapsed" class="flex min-h-0 flex-col">
          <!-- Busca -->
          <div class="flex items-center gap-2 border-b border-[var(--line)] px-4 py-2.5">
            <Search class="h-4 w-4 shrink-0 text-[var(--fg-3)]" />
            <input
              ref="searchInputRef"
              v-model="notesStore.searchQuery"
              type="text"
              aria-label="Buscar anotação"
              placeholder="Buscar título, texto ou #tag..."
              class="w-full bg-transparent text-xs text-[var(--fg-0)] placeholder:text-[var(--fg-3)] outline-none"
            />
            <button
              v-if="notesStore.searchQuery"
              type="button"
              class="text-[var(--fg-3)] hover:text-[var(--fg-0)] cursor-pointer"
              @click="notesStore.searchQuery = ''"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>

          <!-- Filtros rápidos: Todas / Fixadas + Tags -->
          <div class="border-b border-[var(--line)] px-4 py-2">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer"
                :class="
                  !notesStore.onlyPinned && !notesStore.activeTag
                    ? 'text-[var(--fg-0)]'
                    : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
                "
                @click="
                  notesStore.onlyPinned = false;
                  notesStore.activeTag = null;
                "
              >
                Todas ({{ notesStore.items.length }})
              </button>
              <button
                type="button"
                class="font-mono-lex flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer"
                :class="
                  notesStore.onlyPinned
                    ? 'text-[var(--lex-400)]'
                    : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
                "
                @click="notesStore.onlyPinned = !notesStore.onlyPinned"
              >
                <Pin class="h-3 w-3" />
                Fixadas ({{ notesStore.pinnedCount }})
              </button>
            </div>

            <div v-if="notesStore.allTags.length > 0" class="mt-2 flex flex-wrap gap-1">
              <button
                v-for="item in notesStore.allTags.slice(0, 8)"
                :key="item.tag"
                type="button"
                class="font-mono-lex border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer"
                :class="
                  notesStore.activeTag === item.tag
                    ? 'border-[var(--lex-400)] bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                    : 'border-[var(--line)] text-[var(--fg-3)] hover:border-[var(--line-strong)] hover:text-[var(--fg-1)]'
                "
                @click="
                  notesStore.activeTag = notesStore.activeTag === item.tag ? null : item.tag
                "
              >
                #{{ item.tag }}
              </button>
            </div>
          </div>

          <!-- Lista de anotações -->
          <div class="min-h-0 flex-1 divide-y divide-[var(--line-subtle)] overflow-y-auto">
            <div
              v-if="notesStore.filteredItems.length === 0"
              class="px-4 py-12 text-center text-xs text-[var(--fg-3)]"
            >
              Nenhuma anotação encontrada.
            </div>

            <div
              v-for="note in notesStore.filteredItems"
              :key="note.id"
              role="button"
              tabindex="0"
              class="group relative flex flex-col gap-1.5 px-4 py-3.5 text-left transition-colors cursor-pointer"
              :class="
                selectedId === note.id
                  ? 'bg-[#525bff14]'
                  : 'bg-transparent hover:bg-white/[0.025]'
              "
              @click="selectNote(note)"
              @keydown.enter="selectNote(note)"
            >
              <span
                v-if="selectedId === note.id"
                class="absolute bottom-0 left-0 top-0 w-[2px] bg-[var(--lex-400)]"
                aria-hidden="true"
              />

              <div class="flex items-start justify-between gap-2">
                <div class="flex min-w-0 items-center gap-1.5">
                  <Pin
                    v-if="note.pinned"
                    class="h-3 w-3 shrink-0 text-[var(--lex-400)]"
                  />
                  <h2 class="truncate text-sm font-semibold text-[var(--fg-0)]">
                    {{ note.title }}
                  </h2>
                </div>

                <div class="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <button
                    type="button"
                    :title="note.pinned ? 'Desafixar' : 'Fixar no topo'"
                    class="flex h-6 w-6 items-center justify-center text-[var(--fg-3)] hover:text-[var(--lex-300)] cursor-pointer"
                    @click.stop="toggleSidebarPin(note)"
                  >
                    <Pin class="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicar nota"
                    class="flex h-6 w-6 items-center justify-center text-[var(--fg-3)] hover:text-[var(--fg-0)] cursor-pointer"
                    @click.stop="duplicateNote(note.id)"
                  >
                    <CopyPlus class="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Excluir nota"
                    class="flex h-6 w-6 items-center justify-center text-[var(--fg-3)] hover:text-[var(--err)] cursor-pointer"
                    @click.stop="deleteCandidate = note"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p class="line-clamp-2 text-xs leading-relaxed text-[var(--fg-2)]">
                {{ stripHtml(note.content) || 'Sem conteúdo' }}
              </p>

              <div class="mt-0.5 flex items-center justify-between gap-2">
                <span class="font-mono-lex text-[11px] text-[var(--fg-3)]">
                  {{ formatNoteDate(note.date) }}
                </span>
                <div v-if="note.tags && note.tags.length > 0" class="flex items-center gap-1">
                  <span
                    v-for="tag in note.tags.slice(0, 2)"
                    :key="tag"
                    class="font-mono-lex text-[10px] text-[var(--lex-300)]"
                  >
                    #{{ tag }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Área editorial do editor -->
        <section class="flex min-h-0 flex-col">
          <!-- Estado inicial minimalista -->
          <div
            v-if="!showEditor"
            class="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center select-none"
          >
            <img
              :src="whiteHoleUrl"
              alt="Lex Note"
              draggable="false"
              class="w-32 opacity-55 rotate-12 transition-transform active:scale-95"
              @click="tapEmblem()"
            />
            <div class="space-y-1.5">
              <p class="text-xl font-medium text-[var(--fg-0)]">
                “O silêncio antecede a criação”
              </p>
              <p class="text-sm italic text-[var(--fg-3)]">Autor desconhecido</p>
            </div>

            <div class="flex items-center gap-3">
              <BaseButton size="lg" @click="startNewNote">
                <Plus class="h-4 w-4" />
                {{ notesStore.items.length > 0 ? 'Nova anotação' : 'Criar primeira anotação' }}
              </BaseButton>
              <BaseButton size="lg" variant="secondary" @click="triggerImportJson">
                <Upload class="h-4 w-4" />
                Importar backup
              </BaseButton>
            </div>

            <div class="font-mono-lex flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-[11px] text-[var(--fg-3)]">
              <span>Alt+N nova nota</span>
              <span>·</span>
              <span>Ctrl+K buscar</span>
              <span>·</span>
              <span>Ctrl+S salvar</span>
              <span>·</span>
              <span>ESC voltar</span>
            </div>
          </div>

          <!-- Editor aberto e sem caixas aninhadas -->
          <template v-else>
            <!-- Barra de ações da nota -->
            <div class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-6 py-2">
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  title="Voltar para tela principal (ESC)"
                  aria-label="Voltar para tela principal"
                  class="mr-1.5 flex h-7 items-center gap-1.5 border-r border-[var(--line)] pr-3 text-xs font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)] cursor-pointer"
                  @click="closeToHome"
                >
                  <ArrowLeft class="h-3.5 w-3.5" />
                  Início
                </button>

                <button
                  type="button"
                  :title="draftPinned ? 'Desafixar nota' : 'Fixar nota no topo'"
                  class="flex h-7 items-center gap-1.5 px-2.5 text-xs transition-colors cursor-pointer"
                  :class="
                    draftPinned
                      ? 'bg-[var(--lex-500)]/20 text-[var(--lex-300)]'
                      : 'text-[var(--fg-2)] hover:bg-white/5 hover:text-[var(--fg-0)]'
                  "
                  @click="toggleActivePin"
                >
                  <Pin class="h-3.5 w-3.5" />
                  {{ draftPinned ? 'Fixada' : 'Fixar' }}
                </button>

                <button
                  v-if="selectedId"
                  type="button"
                  title="Duplicar esta nota"
                  class="flex h-7 items-center gap-1.5 px-2.5 text-xs text-[var(--fg-2)] transition-colors hover:bg-white/5 hover:text-[var(--fg-0)] cursor-pointer"
                  @click="duplicateNote(selectedId)"
                >
                  <CopyPlus class="h-3.5 w-3.5" />
                  Duplicar
                </button>

                <button
                  type="button"
                  title="Copiar texto limpo"
                  class="flex h-7 items-center gap-1.5 px-2.5 text-xs text-[var(--fg-2)] transition-colors hover:bg-white/5 hover:text-[var(--fg-0)] cursor-pointer"
                  @click="copyActivePlainText"
                >
                  <Check v-if="copiedPlain" class="h-3.5 w-3.5 text-[var(--ok)]" />
                  <Copy v-else class="h-3.5 w-3.5" />
                  {{ copiedPlain ? 'Copiado' : 'Copiar' }}
                </button>

                <button
                  type="button"
                  title="Exportar esta nota em Markdown (.md)"
                  class="flex h-7 items-center gap-1.5 px-2.5 text-xs text-[var(--fg-2)] transition-colors hover:bg-white/5 hover:text-[var(--fg-0)] cursor-pointer"
                  @click="exportActiveMarkdown"
                >
                  <FileCode2 class="h-3.5 w-3.5" />
                  .md
                </button>
              </div>

              <div class="flex items-center gap-2">
                <button
                  v-if="activeNote"
                  type="button"
                  title="Excluir nota"
                  class="flex h-7 items-center gap-1 px-2 text-xs text-[var(--fg-3)] transition-colors hover:text-[var(--err)] cursor-pointer"
                  @click="deleteCandidate = activeNote"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </button>

                <BaseButton size="sm" title="Salvar agora (Ctrl+S)" @click="saveCurrent(false)">
                  <Save class="h-3.5 w-3.5" />
                  Salvar
                </BaseButton>
              </div>
            </div>

            <!-- Título editorial sem bordas + Tags inline -->
            <div class="space-y-2.5 px-8 pb-4 pt-5">
              <input
                ref="titleInputRef"
                v-model="draftTitle"
                type="text"
                aria-label="Título da anotação"
                placeholder="Título da anotação..."
                class="w-full bg-transparent text-2xl font-bold tracking-tight text-[var(--fg-0)] placeholder:text-[var(--fg-3)] outline-none"
              />

              <div class="flex flex-wrap items-center gap-1.5">
                <Hash class="h-3.5 w-3.5 text-[var(--fg-3)]" />
                <span
                  v-for="tag in draftTags"
                  :key="tag"
                  class="font-mono-lex flex items-center gap-1 border border-[var(--line)] bg-white/[0.03] px-2 py-0.5 text-[11px] text-[var(--lex-300)]"
                >
                  #{{ tag }}
                  <button
                    type="button"
                    class="text-[var(--fg-3)] hover:text-[var(--fg-0)] cursor-pointer"
                    @click="removeTag(tag)"
                  >
                    <X class="h-3 w-3" />
                  </button>
                </span>
                <input
                  v-model="newTagInput"
                  type="text"
                  placeholder="adicionar tag + Enter"
                  class="font-mono-lex w-40 bg-transparent text-[11px] text-[var(--fg-1)] placeholder:text-[var(--fg-3)] outline-none"
                  @keydown.enter.prevent="addTag"
                />
              </div>
            </div>

            <!-- Editor rico flush -->
            <RichEditor v-model="draftContent" />

            <!-- Rodapé com métricas em tempo real -->
            <div class="flex items-center justify-between border-t border-[var(--line)] px-6 py-2 font-mono-lex text-[11px] text-[var(--fg-3)]">
              <div class="flex items-center gap-4">
                <span>{{ metrics.words }} {{ metrics.words === 1 ? 'palavra' : 'palavras' }}</span>
                <span>{{ metrics.chars }} caracteres</span>
                <span v-if="metrics.readingMinutes > 0">
                  ~{{ metrics.readingMinutes }} min de leitura
                </span>
              </div>
              <span v-if="activeNote">
                Atualizado em {{ formatNoteDate(activeNote.date) }}
              </span>
              <span v-else>Rascunho</span>
            </div>
          </template>
        </section>
      </div>
    </main>

    <!-- Modal de confirmação de exclusão -->
    <div
      v-if="deleteCandidate"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
      @click.self="deleteCandidate = null"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        class="draft-frame draft-frame--accent w-[420px] bg-[var(--bg-0)] p-6"
      >
        <div class="flex items-start justify-between gap-2">
          <h3 id="confirm-delete-title" class="text-base font-bold text-[var(--fg-0)]">
            Excluir anotação?
          </h3>
          <IconButton label="Fechar" variant="ghost" size="sm" @click="deleteCandidate = null">
            <X class="h-4 w-4" />
          </IconButton>
        </div>
        <p class="mt-2 text-sm text-[var(--fg-2)]">
          A nota <strong class="text-[var(--fg-0)]">{{ deleteCandidate.title }}</strong> será
          removida permanentemente.
        </p>
        <div class="mt-5 flex justify-end gap-2.5">
          <BaseButton variant="secondary" @click="deleteCandidate = null">Cancelar</BaseButton>
          <BaseButton variant="danger" @click="confirmDelete">Excluir</BaseButton>
        </div>
      </div>
    </div>

    <ToastHost />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Plus, Search, Trash2, Save, X } from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import { useNotesStore } from '@/stores/notes';
import { useUiStore } from '@/stores/ui';
import { formatNoteDate } from '@/features/notes/notes.repo';
import { stripHtml } from '@/shared/sanitize';
import type { NoteItem } from '@/types/models';
import RichEditor from '@/features/notes/RichEditor.vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import IconButton from '@/components/ui/IconButton.vue';
import ToastHost from '@/components/ui/ToastHost.vue';

const notesStore = useNotesStore();
const ui = useUiStore();

const selectedId = ref<string | null>(null);
const draftTitle = ref('');
const draftContent = ref('');
const isCreatingNew = ref(false);
const deleteCandidate = ref<NoteItem | null>(null);
const autosaveStatus = ref<'idle' | 'saving' | 'saved'>('idle');

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

const activeNote = computed(() =>
  selectedId.value ? notesStore.items.find((n) => n.id === selectedId.value) ?? null : null,
);

const showEditor = computed(() => isCreatingNew.value || activeNote.value !== null);

onMounted(async () => {
  await notesStore.load();
  if (notesStore.items.length > 0 && notesStore.items[0]) {
    selectNote(notesStore.items[0]);
  }
});

function selectNote(note: NoteItem): void {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  isCreatingNew.value = false;
  selectedId.value = note.id;
  draftTitle.value = note.title;
  draftContent.value = note.content;
  autosaveStatus.value = 'idle';
}

function startNewNote(): void {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  isCreatingNew.value = true;
  selectedId.value = null;
  draftTitle.value = '';
  draftContent.value = '';
  autosaveStatus.value = 'idle';
}

async function saveCurrent(silent = false): Promise<void> {
  if (!draftTitle.value.trim()) {
    if (!silent) ui.notify('fillTitle');
    return;
  }

  autosaveStatus.value = 'saving';
  const saved = await notesStore.save(
    { title: draftTitle.value, content: draftContent.value },
    selectedId.value,
  );
  selectedId.value = saved.id;
  isCreatingNew.value = false;
  autosaveStatus.value = 'saved';
  if (!silent) {
    ui.pushToast({
      variant: 'success',
      title: 'Nota salva',
      message: 'Alterações gravadas com segurança.',
      durationMs: 1800,
    });
  }
}

watch([draftTitle, draftContent], () => {
  if (!showEditor.value) return;
  if (!draftTitle.value.trim()) return;
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    void saveCurrent(true);
  }, 900);
});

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
    }
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header
      class="flex h-16 items-center justify-between border-b border-[var(--line)] bg-[var(--bg-0)] px-8"
    >
      <div class="flex items-center gap-3">
        <img :src="whiteHoleUrl" alt="Lex" class="h-8 w-8 opacity-90" />
        <div class="flex items-baseline gap-2.5">
          <span class="font-brand-lex text-lg font-bold tracking-[0.12em] uppercase text-[var(--fg-0)]">
            Lex
          </span>
          <span
            class="font-mono-lex text-xs font-semibold uppercase tracking-[0.16em] text-[var(--lex-300)]"
          >
            Note
          </span>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <span v-if="autosaveStatus === 'saving'" class="font-mono-lex text-xs text-[var(--fg-3)]">
          Salvando...
        </span>
        <span
          v-else-if="autosaveStatus === 'saved'"
          class="font-mono-lex text-xs text-[var(--ok)]"
        >
          Salvo automaticamente
        </span>

        <BaseButton @click="startNewNote">
          <Plus class="h-4 w-4" />
          Nova nota
        </BaseButton>
      </div>
    </header>

    <main class="mx-auto flex w-full max-w-6xl flex-1 p-8">
      <div class="draft-frame grid flex-1 grid-cols-[340px_1fr] divide-x divide-[var(--line)]">
        <aside class="flex flex-col">
          <div class="border-b border-[var(--line)] p-4">
            <BaseInput
              v-model="notesStore.searchQuery"
              aria-label="Buscar anotação"
              placeholder="Buscar anotação..."
            >
              <template #prefix>
                <Search class="h-4 w-4" />
              </template>
            </BaseInput>
          </div>

          <div class="flex-1 divide-y divide-[var(--line-subtle)] overflow-y-auto">
            <div
              v-if="notesStore.filteredItems.length === 0"
              class="py-12 text-center text-sm text-[var(--fg-3)]"
            >
              Nenhuma anotação encontrada.
            </div>

            <div
              v-for="note in notesStore.filteredItems"
              :key="note.id"
              role="button"
              tabindex="0"
              class="group relative flex flex-col gap-1.5 px-5 py-4 text-left transition-colors cursor-pointer"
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
                <h2 class="truncate text-[15px] font-semibold text-[var(--fg-0)]">
                  {{ note.title }}
                </h2>
                <IconButton
                  label="Excluir nota"
                  variant="danger"
                  size="sm"
                  class="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                  @click.stop="deleteCandidate = note"
                >
                  <Trash2 class="h-4 w-4" />
                </IconButton>
              </div>

              <p class="line-clamp-2 text-[13px] text-[var(--fg-2)]">
                {{ stripHtml(note.content) || 'Sem conteúdo' }}
              </p>

              <span class="mt-0.5 font-mono-lex text-xs text-[var(--fg-3)]">
                {{ formatNoteDate(note.date) }}
              </span>
            </div>
          </div>
        </aside>

        <section class="flex flex-col p-6">
          <div
            v-if="!showEditor"
            class="flex flex-1 flex-col items-center justify-center gap-6 text-center select-none"
          >
            <img
              :src="whiteHoleUrl"
              alt="Estado vazio"
              draggable="false"
              class="w-40 opacity-55 rotate-12"
            />
            <div class="space-y-1.5">
              <p class="text-xl font-medium text-[var(--fg-0)]">“O silêncio antecede a criação”</p>
              <p class="text-sm italic text-[var(--fg-3)]">Autor desconhecido</p>
            </div>
            <BaseButton size="lg" @click="startNewNote">
              <Plus class="h-4 w-4" />
              Criar primeira anotação
            </BaseButton>
          </div>

          <template v-else>
            <div class="mb-5 flex items-center gap-3">
              <BaseInput
                v-model="draftTitle"
                aria-label="Título da anotação"
                placeholder="Título da anotação..."
              />

              <BaseButton size="lg" @click="saveCurrent(false)">
                <Save class="h-4 w-4" />
                Salvar
              </BaseButton>
            </div>

            <RichEditor v-model="draftContent" />
          </template>
        </section>
      </div>
    </main>

    <div
      v-if="deleteCandidate"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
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

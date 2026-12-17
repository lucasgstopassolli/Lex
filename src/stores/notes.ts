import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { NoteItem } from '@/types/models';
import {
  deleteNoteById,
  filterNotes,
  importNotesFromJson,
  listNotes,
  upsertNote,
} from '@/features/notes/notes.repo';

export const useNotesStore = defineStore('notes', () => {
  const items = ref<NoteItem[]>([]);
  const searchQuery = ref('');
  const loaded = ref(false);

  const filteredItems = computed(() => filterNotes(items.value, searchQuery.value));

  async function load(): Promise<void> {
    items.value = await listNotes();
    loaded.value = true;
  }

  async function save(payload: { title: string; content: string }, id?: string | null): Promise<NoteItem> {
    const { notes, saved } = await upsertNote(payload, id);
    items.value = notes;
    return saved;
  }

  async function remove(id: string): Promise<void> {
    items.value = await deleteNoteById(id);
  }

  async function importJson(rawJson: string): Promise<void> {
    items.value = await importNotesFromJson(rawJson);
  }

  function exportJson(): string {
    return JSON.stringify(items.value, null, 2);
  }

  return {
    items,
    searchQuery,
    filteredItems,
    loaded,
    load,
    save,
    remove,
    importJson,
    exportJson,
  };
});

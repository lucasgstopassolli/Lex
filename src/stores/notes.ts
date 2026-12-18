import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { NoteItem } from '@/types/models';
import {
  deleteNoteById,
  duplicateNoteById,
  filterNotes,
  importNotesFromJson,
  listNotes,
  togglePinNoteById,
  upsertNote,
} from '@/features/notes/notes.repo';

export const useNotesStore = defineStore('notes', () => {
  const items = ref<NoteItem[]>([]);
  const searchQuery = ref('');
  const onlyPinned = ref(false);
  const activeTag = ref<string | null>(null);
  const loaded = ref(false);

  const allTags = computed(() => {
    const counts = new Map<string, number>();
    for (const note of items.value) {
      for (const tag of note.tags ?? []) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }));
  });

  const pinnedCount = computed(() => items.value.filter((n) => n.pinned).length);

  const filteredItems = computed(() =>
    filterNotes(items.value, searchQuery.value, {
      onlyPinned: onlyPinned.value,
      activeTag: activeTag.value,
    }),
  );

  async function load(): Promise<void> {
    items.value = await listNotes();
    loaded.value = true;
  }

  async function save(
    payload: { title: string; content: string; pinned?: boolean; tags?: string[] },
    id?: string | null,
  ): Promise<NoteItem> {
    const { notes, saved } = await upsertNote(payload, id);
    items.value = notes;
    return saved;
  }

  async function togglePin(id: string): Promise<void> {
    items.value = await togglePinNoteById(id);
  }

  async function duplicate(id: string): Promise<NoteItem | null> {
    const { notes, duplicated } = await duplicateNoteById(id);
    items.value = notes;
    return duplicated;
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
    onlyPinned,
    activeTag,
    allTags,
    pinnedCount,
    filteredItems,
    loaded,
    load,
    save,
    togglePin,
    duplicate,
    remove,
    importJson,
    exportJson,
  };
});

import type { NoteItem } from '@/types/models';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { sanitizeHtml, stripHtml } from '@/shared/sanitize';

export function generateNoteId(): string {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function filterNotes(notes: NoteItem[], query: string): NoteItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter(
    (note) =>
      note.title.toLowerCase().includes(q) || stripHtml(note.content).toLowerCase().includes(q),
  );
}

export function formatNoteDate(isoDate: string): string {
  return new Date(isoDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function listNotes(): Promise<NoteItem[]> {
  const notes = await getStorageValue('notes');
  return [...notes].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function upsertNote(
  payload: { title: string; content: string },
  id?: string | null,
): Promise<{ notes: NoteItem[]; saved: NoteItem }> {
  const notes = await listNotes();
  const cleanTitle = payload.title.trim();
  const cleanContent = sanitizeHtml(payload.content);
  const now = new Date().toISOString();

  let saved: NoteItem;
  let updated: NoteItem[];

  if (id) {
    const existing = notes.find((n) => n.id === id);
    if (existing) {
      saved = { ...existing, title: cleanTitle, content: cleanContent, date: now };
      updated = [saved, ...notes.filter((n) => n.id !== id)];
    } else {
      saved = { id, title: cleanTitle, content: cleanContent, date: now };
      updated = [saved, ...notes];
    }
  } else {
    saved = { id: generateNoteId(), title: cleanTitle, content: cleanContent, date: now };
    updated = [saved, ...notes];
  }

  await setStorageValue('notes', updated);
  return { notes: updated, saved };
}

export async function deleteNoteById(id: string): Promise<NoteItem[]> {
  const notes = await listNotes();
  const updated = notes.filter((n) => n.id !== id);
  await setStorageValue('notes', updated);
  return updated;
}

export function parseImportedNotesJson(rawJson: string): NoteItem[] {
  const parsed = JSON.parse(rawJson) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('JSON root must be an array of notes');
  }

  return parsed.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid note at index ${idx}`);
    }
    const record = item as Record<string, unknown>;
    return {
      id: typeof record.id === 'string' && record.id ? record.id : generateNoteId(),
      title: typeof record.title === 'string' ? record.title.trim() || 'Sem título' : 'Sem título',
      content: typeof record.content === 'string' ? sanitizeHtml(record.content) : '',
      date: record.date ? new Date(String(record.date)).toISOString() : new Date().toISOString(),
    };
  });
}

export async function importNotesFromJson(rawJson: string): Promise<NoteItem[]> {
  const imported = parseImportedNotesJson(rawJson);
  const existing = await listNotes();
  const byId = new Map<string, NoteItem>();
  for (const note of existing) byId.set(note.id, note);
  for (const note of imported) byId.set(note.id, note);

  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  await setStorageValue('notes', merged);
  return merged;
}

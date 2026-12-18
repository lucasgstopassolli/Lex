import type { NoteItem } from '@/types/models';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { sanitizeHtml, stripHtml } from '@/shared/sanitize';

export function generateNoteId(): string {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase().replace(/^#+/, '').slice(0, 24);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    cleaned.push(tag);
    if (cleaned.length >= 8) break;
  }
  return cleaned;
}

export function sortNotes(notes: NoteItem[]): NoteItem[] {
  return [...notes].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
}

export function filterNotes(
  notes: NoteItem[],
  query: string,
  options?: { onlyPinned?: boolean; activeTag?: string | null },
): NoteItem[] {
  const q = query.trim().toLowerCase();
  const onlyPinned = Boolean(options?.onlyPinned);
  const activeTag = options?.activeTag?.trim().toLowerCase() || null;

  return notes.filter((note) => {
    if (onlyPinned && !note.pinned) return false;
    if (activeTag && !(note.tags ?? []).includes(activeTag)) return false;
    if (!q) return true;

    const inTitle = note.title.toLowerCase().includes(q);
    const inContent = stripHtml(note.content).toLowerCase().includes(q);
    const inTags = (note.tags ?? []).some((t) => t.toLowerCase().includes(q));
    return inTitle || inContent || inTags;
  });
}

export function formatNoteDate(isoDate: string): string {
  return new Date(isoDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getNoteMetrics(html: string): {
  words: number;
  chars: number;
  readingMinutes: number;
} {
  const plain = stripHtml(html).trim();
  if (!plain) return { words: 0, chars: 0, readingMinutes: 0 };
  const words = plain.split(/\s+/).filter(Boolean).length;
  const chars = plain.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes };
}

export function noteToMarkdown(note: Pick<NoteItem, 'title' | 'content' | 'tags'>): string {
  const body = note.content
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
    .replace(/<li[^>]*data-list="checked"[^>]*>(.*?)<\/li>/gi, '- [x] $1\n')
    .replace(/<li[^>]*data-list="unchecked"[^>]*>(.*?)<\/li>/gi, '- [ ] $1\n')
    .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
    .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n')
    .replace(/<pre[^>]*>(.*?)<\/pre>/gis, '```\n$1\n```\n\n')
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
    .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const tagLine = note.tags && note.tags.length > 0 ? `\n\nTags: ${note.tags.map((t) => `#${t}`).join(' ')}` : '';
  return `# ${note.title || 'Sem título'}${tagLine}\n\n${body}\n`;
}

export async function listNotes(): Promise<NoteItem[]> {
  const notes = await getStorageValue('notes');
  return sortNotes(notes);
}

export async function upsertNote(
  payload: { title: string; content: string; pinned?: boolean; tags?: string[] },
  id?: string | null,
): Promise<{ notes: NoteItem[]; saved: NoteItem }> {
  const notes = await listNotes();
  const cleanTitle = payload.title.trim();
  const cleanContent = sanitizeHtml(payload.content);
  const now = new Date().toISOString();

  let saved: NoteItem;
  let nextList: NoteItem[];

  if (id) {
    const existing = notes.find((n) => n.id === id);
    if (existing) {
      saved = {
        ...existing,
        title: cleanTitle,
        content: cleanContent,
        date: now,
        pinned: payload.pinned ?? existing.pinned ?? false,
        tags: payload.tags !== undefined ? normalizeTags(payload.tags) : (existing.tags ?? []),
      };
      nextList = [saved, ...notes.filter((n) => n.id !== id)];
    } else {
      saved = {
        id,
        title: cleanTitle,
        content: cleanContent,
        date: now,
        pinned: Boolean(payload.pinned),
        tags: normalizeTags(payload.tags),
      };
      nextList = [saved, ...notes];
    }
  } else {
    saved = {
      id: generateNoteId(),
      title: cleanTitle,
      content: cleanContent,
      date: now,
      pinned: Boolean(payload.pinned),
      tags: normalizeTags(payload.tags),
    };
    nextList = [saved, ...notes];
  }

  const updated = sortNotes(nextList);
  await setStorageValue('notes', updated);
  return { notes: updated, saved };
}

export async function togglePinNoteById(id: string): Promise<NoteItem[]> {
  const notes = await listNotes();
  const updated = sortNotes(
    notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
  );
  await setStorageValue('notes', updated);
  return updated;
}

export async function duplicateNoteById(id: string): Promise<{ notes: NoteItem[]; duplicated: NoteItem | null }> {
  const notes = await listNotes();
  const source = notes.find((n) => n.id === id);
  if (!source) return { notes, duplicated: null };

  const duplicated: NoteItem = {
    ...source,
    id: generateNoteId(),
    title: `${source.title} (cópia)`,
    date: new Date().toISOString(),
    pinned: false,
    tags: [...(source.tags ?? [])],
  };

  const updated = sortNotes([duplicated, ...notes]);
  await setStorageValue('notes', updated);
  return { notes: updated, duplicated };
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
      pinned: Boolean(record.pinned),
      tags: Array.isArray(record.tags)
        ? normalizeTags(record.tags.filter((t): t is string => typeof t === 'string'))
        : [],
    };
  });
}

export async function importNotesFromJson(rawJson: string): Promise<NoteItem[]> {
  const imported = parseImportedNotesJson(rawJson);
  const existing = await listNotes();
  const byId = new Map<string, NoteItem>();
  for (const note of existing) byId.set(note.id, note);
  for (const note of imported) byId.set(note.id, note);

  const merged = sortNotes(Array.from(byId.values()));
  await setStorageValue('notes', merged);
  return merged;
}

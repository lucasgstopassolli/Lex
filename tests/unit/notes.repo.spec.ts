import { describe, expect, it } from 'vitest';
import {
  deleteNoteById,
  filterNotes,
  importNotesFromJson,
  listNotes,
  upsertNote,
} from '@/features/notes/notes.repo';

describe('notes.repo', () => {
  it('sanitizes HTML on save and supports CRUD + search', async () => {
    const { saved } = await upsertNote({
      title: 'Minha nota',
      content: '<p>Olá <strong>mundo</strong></p><img src=x onerror=alert(1)>',
    });

    expect(saved.content).not.toContain('onerror');
    expect(saved.content).toContain('<strong>mundo</strong>');

    const all = await listNotes();
    expect(all).toHaveLength(1);
    expect(filterNotes(all, 'mundo')).toHaveLength(1);
    expect(filterNotes(all, 'inexistente')).toHaveLength(0);

    await deleteNoteById(saved.id);
    expect(await listNotes()).toHaveLength(0);
  });

  it('imports and sanitizes JSON notes', async () => {
    const json = JSON.stringify([
      { id: 'n1', title: 'Backup', content: '<p>Ok</p><script>alert(1)</script>', date: '2025-01-01T00:00:00.000Z' },
    ]);
    const notes = await importNotesFromJson(json);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.content).not.toContain('<script>');
  });
});

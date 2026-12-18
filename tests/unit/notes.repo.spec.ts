import { describe, expect, it } from 'vitest';
import {
  deleteNoteById,
  duplicateNoteById,
  filterNotes,
  getNoteMetrics,
  importNotesFromJson,
  listNotes,
  noteToMarkdown,
  togglePinNoteById,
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

  it('supports pinning, tags filtering, duplication, metrics and markdown export', async () => {
    const { saved: first } = await upsertNote({
      title: 'Deploy WP',
      content: '<h2>Checklist</h2><p>Fazer backup completo</p>',
      tags: ['#WordPress', 'deploy'],
    });
    const { saved: second } = await upsertNote({
      title: 'Ideia',
      content: '<p>Layout minimalista</p>',
      tags: ['design'],
    });

    const pinnedList = await togglePinNoteById(first.id);
    expect(pinnedList[0]?.id).toBe(first.id);
    expect(filterNotes(pinnedList, '', { onlyPinned: true })).toHaveLength(1);
    expect(filterNotes(pinnedList, '', { activeTag: 'wordpress' })).toHaveLength(1);

    const { duplicated } = await duplicateNoteById(second.id);
    expect(duplicated?.title).toBe('Ideia (cópia)');

    const metrics = getNoteMetrics(first.content);
    expect(metrics.words).toBeGreaterThanOrEqual(3);

    const md = noteToMarkdown({
      title: first.title,
      content: '<h2>Checklist</h2><p>Fazer backup completo</p>',
      tags: first.tags,
    });
    expect(md).toContain('# Deploy WP');
    expect(md).toContain('#wordpress');
    expect(md).toContain('## Checklist');
  });
});

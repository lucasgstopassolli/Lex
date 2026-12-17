export const legacyNotesFixture = [
  {
    id: 'note_1700000000001',
    title: 'Reunião WordPress — Ações',
    content: '<p>Atualizar <strong>Elementor</strong> e configurar <em>redirects 301</em>.</p><ul><li>Backup</li><li>Testar formulário</li></ul>',
    date: '2025-05-10T14:30:00.000Z',
  },
  {
    id: 'note_1700000000002',
    title: 'Checklist de deploy',
    content: '<p>Conferir SSL e cache.</p>',
    date: '2025-05-11T09:15:00.000Z',
  },
  {
    id: 'note_1700000000003',
    title: '<script>alert("xss")</script> Título perigoso',
    content: '<p>Texto seguro</p><img src=x onerror=alert(1)>',
    date: '2025-05-12T18:00:00.000Z',
  },
];

export const legacyFavoritesFixture = [
  {
    book: 'Provérbios',
    verse: '3:5',
    content: 'Confia no SENHOR de todo o teu coração e não te estribes no teu próprio entendimento.',
    bookId: 'PRO',
    chapter: 3,
    id: 'PRO-3-3:5',
  },
];

export const legacyStorageFixture = {
  favoriteVerses: legacyFavoritesFixture,
  designModeEnabled: false,
  lastMainTab: 'but-wordpress-tab',
  lastWordpressTab: 'but-plugins-tab',
  lastDesignTab: 'but-contrast-checker-tab',
  lastToolsTab: 'but-form-mask-validation-tab',
};

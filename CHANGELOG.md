# Changelog

Todas as mudanças notáveis do projeto **Lex** serão documentadas neste arquivo.

## [2.0.0] - 2026-12-17

### Adicionado
- Reconstrução completa em **Vue 3 + TypeScript + Pinia + Tailwind CSS v4** sobre **WXT / Vite** (Manifest V3).
- Novo design system escuro em tons de índigo/azul-noite com trilho lateral de ícones, chip de contexto da aba ativa e rodapé de status.
- **Command Palette (`Ctrl+K` ou `/`)** e atalhos numéricos `1–5` para navegar rapidamente entre ferramentas.
- **Tela de Configurações**: exportar/importar notas em JSON, gerenciar sites autorizados para o Tool Island, ativação global opcional e limpeza de dados locais.
- **Filtro de busca local** no catálogo de 15 plugins WordPress.
- **Lex Note** em layout dedicado de 2 colunas (lista + editor Quill 2) com autosave com debounce e diálogo de confirmação para exclusão.
- Suíte de testes automatizados com **Vitest** e **@vue/test-utils**.
- Migração automática e idempotente dos dados v1 → v2 (`localStorage.notes` → `chrome.storage.local` com backup `notes_backup_v1`, e memória de abas antigas → rotas Vue).

### Alterado
- Ícones e fontes empacotados 100% localmente (`lucide-vue-next`, `@fontsource-variable/quicksand`, `@fontsource-variable/jetbrains-mono`, `@fontsource/fleur-de-leah`), removendo chamadas em runtime para Iconify API, Google Fonts e `ps.w.org`.
- Permissões reduzidas seguindo privilégio mínimo: removidos `tabs`, `web_accessible_resources` amplo e content scripts estáticos em `*://*/*`. `optional_host_permissions` usado sob demanda para recursos de `wp-admin`.
- Comando global `Ctrl+Shift+2` migrado para `_execute_action`.
- **Tool Island** reescrito em Vue montado dentro de **Shadow DOM** para isolamento total de CSS no `wp-admin`.

### Removido
- Removido o easter egg **Asteroids** e a dependência `p5.js`, reduzindo drasticamente o tamanho do pacote.

### Corrigido
- Eliminados riscos de XSS na renderização de títulos de notas e versículos bíblicos (interpolação Vue + sanitização DOMPurify).
- Unificada a lógica de aguardar carregamento de aba (`waitForTabComplete`) com timeout e limpeza de listeners.
- Removido código morto e arquivos vazios (`changelog.html`, `downloads.html`, `bootstrap`).

## [1.0.0] - 2025
- Versão inicial em HTML/JS vanilla com Bootstrap 5.3.

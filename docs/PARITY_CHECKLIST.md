# Checklist de Paridade Funcional — Lex v2

> Legenda: `[x]` implementado e verificado por build/testes; itens que dependem de ambiente WordPress real/navegador ficam anotados para validação manual final no Chrome.

## 2.1 Popup — Início
- [x] Versículo aleatório (Provérbios, Salmos, Eclesiastes) via `bible-api.com` (`src/features/home/bible.api.ts`)
- [x] Skeleton durante carregamento + mensagem de erro amigável + tentar novamente (`VerseCard.vue`)
- [x] Copiar versículo no formato `"{texto} ({livro} {cap}:{vers})"` (`formatVerseForClipboard`)
- [x] Abrir capítulo no Bíblia Online (`https://www.bibliaonline.com.br/ara/{book_id}/{chapter}/`)
- [x] Favoritar/desfavoritar versículo (id = `{bookId}-{chapter}-{verse}`) (`src/stores/favorites.ts`)
- [x] Painel lateral de favoritos (abrir/fechar, listar, remover com sync do ícone atual, estado vazio) (`FavoritesDrawer.vue`)

## 2.2 Popup — WordPress
- [x] Detector de WordPress (3 checagens: meta generator, REST API link, `/wp-content/` ou `/wp-includes/`) + status geral + detalhes + recarregar (`DetectorPanel.vue`, `wp.service.ts`)
- [x] Download do WordPress (`latest.zip`)
- [x] Catálogo de 15 plugins com filtro local, Ver (destaque com animação pulse via `insertCSS`) e Instalar (`PluginGrid.vue`, `PluginCard.vue`, `src/data/plugins.ts`)
- [x] Estados: carregando / não é WP / conteúdo
- [x] Redirecionamento 301 (plugin Redirection): domínio, slug, destino `/`, checagem do plugin, nonce em world `MAIN`, POST na REST API com payload idêntico, recarregar, validações (`RedirectForm.vue`, `redirection.service.ts`)

## 2.3 Popup — Design
- [x] Color Picker HSV com conversão bidirecional HEX ⇄ RGB ⇄ HSL, preview, copiar e suporte a teclado (`ColorPicker.vue`, `lib/color.ts`)
- [x] Contrast Checker WCAG 2.1: luminância, razão, badges AA/AAA/FAIL (normal e grande), preview (`ContrastChecker.vue`, `lib/contrast.ts`)
- [x] Gradient Generator: linear (0–360°) e radial, 2 cores, preview, CSS copiável (`GradientGenerator.vue`, `lib/gradient.ts`)

## 2.4 Popup — Ferramentas
- [x] Validação de e-mail corporativo: gera e copia `<script>` minificado idêntico ao legado (`EmailValidation.vue`, `lib/emailSnippet.ts`)
- [x] Design Mode (`document.designMode`) liga/desliga na aba ativa, estado persistido, limpeza de `contenteditable` e `blur` (`DesignModeCard.vue`, `designMode.service.ts`)

## 2.5 Páginas extras e conteúdo injetado
- [x] Lex Note: CRUD, Quill 2, DOMPurify, busca em tempo real, autosave, estado vazio, data pt-BR, confirmação ao deletar (`NotesApp.vue`, `RichEditor.vue`, `notes.repo.ts`)
- ~~Easter egg Asteroids~~ *(removido por decisão D-8 a pedido do usuário)*
- [x] Tool Island em `wp-admin/edit.php` (Shadow DOM + Vue): expandir/recolher, Editar todos, Ver todos, Ver selecionados (`wp-admin-island.ts`, `ToolIsland.vue`)
- [x] CSS de destaque `pulse-animation` no `wp-admin` (`wp.service.ts`)

## 2.6 Transversal
- [x] Atalho global `Ctrl+Shift+2` (`_execute_action` em `wxt.config.ts`)
- [x] Memória de navegação (`uiLastRoute` + migração das chaves antigas)
- [x] Toasts/alertas com todas as mensagens em pt-BR (`ToastHost.vue`, `src/i18n/pt-BR.ts`)
- [x] Command Palette (`Ctrl+K` / `/`) e atalhos `1–5`
- [x] Exportar/Importar notas (JSON), gerenciar origens autorizadas e Configurações (`SettingsView.vue`)

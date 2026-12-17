# Guia de Migração de Dados — Lex v1 → v2

## Mapeamento de chaves

| Chave v1 | Origem v1 | Chave v2 | Origem v2 | Estratégia |
|----------|-----------|----------|-----------|------------|
| `notes` | `localStorage` | `notes` | `chrome.storage.local` | Migração idempotente na 1ª execução; mantém `notes_backup_v1` em `localStorage` por 1 versão |
| `favoriteVerses` | `chrome.storage.local` | `favoriteVerses` | `chrome.storage.local` | Mantida com mesmo formato `{book, verse, content, bookId, chapter, id}` |
| `designModeEnabled` | `chrome.storage.local` | `designModeEnabled` | `chrome.storage.local` | Mantida |
| `lastMainTab`, `lastWordpressTab`, `lastDesignTab`, `lastToolsTab` | `chrome.storage.local` | `uiLastRoute` | `chrome.storage.local` | Mapeada para a rota Vue correspondente na migração |
| — | — | `schemaVersion` | `chrome.storage.local` | Definida como `2` após migração concluída |

## Mapeamento de abas antigas para rotas v2

- `but-initial-tab` → `/`
- `but-wordpress-tab` + `but-main-wp-tab` → `/wordpress`
- `but-wordpress-tab` + `but-plugins-tab` → `/wordpress/plugins`
- `but-wordpress-tab` + `but-redirection-tab` → `/wordpress/redirection`
- `but-design-tab` + `but-color-picker-tab` → `/design`
- `but-design-tab` + `but-contrast-checker-tab` → `/design/contrast`
- `but-design-tab` + `but-gradient-generator-tab` → `/design/gradient`
- `but-tools-tab` → `/tools`

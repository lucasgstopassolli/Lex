# Decisões de Arquitetura — Lex v2 (Vue 3)

## D-1: Content script do `wp-admin` (Tool Island)
- **Escolha:** Registro dinâmico via `chrome.scripting.registerContentScripts` por origem autorizada (usando `optional_host_permissions: ["<all_urls>"]`), acompanhado de opção nas Configurações para ativar em todos os `wp-admin` (solicitando `<all_urls>` opcional) e banner contextual na aba WordPress.
- **Motivo:** Privilégio mínimo e melhor conformidade com a Chrome Web Store, evitando o aviso amplo "Ler e alterar todos os seus dados em todos os sites" na instalação.

## D-2: Gerenciador de pacotes (`npm` em vez de `pnpm`)
- **Escolha:** Usar `npm` (v11.17.0 já instalado no ambiente) em vez de `pnpm`.
- **Motivo:** `pnpm` não está instalado globalmente no ambiente de execução; `npm` garante instalação e build reproduzíveis sem dependências globais extras. Os scripts (`dev`, `build`, `zip`, `lint`, `typecheck`, `test`) permanecem idênticos.

## D-3: Ícones de plugins WordPress
- **Escolha:** Ícones SVG locais/fallback tipados com monogramas coloridos por categoria + suporte a ícones locais em `src/assets/img/plugins/` (sem chamadas externas em runtime para `ps.w.org` nem `api.iconify.design`).
- **Motivo:** Regra de ouro #3 — zero dependência de CDN/API externa para ícones, funcionamento 100% offline e conformidade estrita com CSP/privacidade da Chrome Web Store.

## D-4: Descarte de chaves mortas do `storage.js` legado
- **Escolha:** Descartar as funções/chaves não utilizadas `helpers`, `config`, `resources` e a referência quebrada a `Toast` global.
- **Motivo:** Eram código morto sem consumidores na extensão v1.0.0.

## D-5: Fonte `Fleur De Leah`
- **Escolha:** Usar `@fontsource-variable/quicksand` (UI) e `@fontsource-variable/jetbrains-mono` (valores/códigos) empacotadas localmente; usar `@fontsource/fleur-de-leah` localmente apenas para o wordmark do Lex.
- **Motivo:** Sem requisições ao Google Fonts em runtime.

## D-6: Permissão `clipboardWrite`
- **Escolha:** Mantida em `permissions` no manifest como garantia para fluxos assíncronos de cópia (ex.: após geração de snippet), usando `navigator.clipboard.writeText` com fallback seguro.

## D-7: Comando de teclado `_execute_action`
- **Escolha:** Substituir comando customizado `open-popup` + `chrome.action.openPopup()` pelo comando reservado `_execute_action` com atalho `Ctrl+Shift+2` (`Command+Shift+2` no macOS).
- **Motivo:** Recomendação oficial do Manifest V3 para abrir o popup de forma confiável sem depender de `action.openPopup()`.

## D-8: Remoção do easter egg Asteroids (`p5.js`)
- **Escolha:** Remover completamente o mini-jogo Asteroids, sua página `asteroids.html`, o detector `isAsteroidsNote` e a dependência `p5.js` (~1 MB no bundle).
- **Motivo:** Solicitação explícita do usuário para manter a extensão mais limpa, focada e leve.


# Decisões de Arquitetura — Lex v2 (Vue 3)

## D-1: Permissões de host e Tool Island no `wp-admin`
- **Escolha:** Declarar `host_permissions: ["<all_urls>"]` diretamente no `manifest.json` (sem `optional_host_permissions` por site) e ativar o Tool Island em `*://*/wp-admin/edit.php*` por padrão, mantendo toggle nas Configurações.
- **Motivo:** Solicitação explícita do usuário para eliminar o prompt de autorização a cada site visitado e agilizar o fluxo de trabalho diário em múltiplos projetos WordPress.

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

## D-9: Remoção do recurso de Redirect 301
- **Escolha:** Remover o formulário, serviço (`redirection.service.ts`), rota `/wordpress/redirection`, aba e mensagens do recurso de criação de Redirect 301.
- **Motivo:** Recurso marcado como obsoleto pelo usuário.

## D-10: Substituição do Color Picker / Conta-gotas por Paleta de Cores da Página
- **Escolha:** Remover `ColorPicker.vue` e `color-eyedropper.ts` e substituir a aba **Design → Paleta** por um extrator automático da paleta de cores da página ativa (`getComputedStyle` de fundos, textos, bordas e SVGs).
- **Motivo:** Solicitação explícita do usuário por um recurso mais confiável e direto para capturar a paleta completa de qualquer site.




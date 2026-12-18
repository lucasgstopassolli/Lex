<div align="center">
  <img src="public/icon/128.png" alt="Lex Logo" width="96" />
  <h1>Lex v2</h1>
  <p><strong>Ferramentas rápidas para WordPress, Design e Produtividade no Chrome (Manifest V3 + Vue 3).</strong></p>
</div>

---

## ✨ Recursos

- **Início:** versículo bíblico aleatório (Almeida ARA via `bible-api.com`), cópia rápida, link para capítulo completo, favoritos em painel lateral e atalhos rápidos.
- **WordPress:**
  - Painel de **Gerenciamento & Saúde** com análise de criticidade na home pública, versão do WordPress e gerenciamento completo de plugins instalados (Ativar/Desativar, Atualizar e Excluir).
  - Suporte automático a instalações WordPress em subdiretórios (ex.: `/blog/`).
  - Catálogo curado de **15 plugins essenciais** com filtro local, **Ver** (destaca com animação *pulse* no `wp-admin`) e **Instalar**.
  - **Tool Island** em `wp-admin/edit.php` (isolado em Shadow DOM) com *Editar todos*, *Ver todos* e *Ver selecionados*.
- **Design & CSS:** Color Picker HSV (HEX ⇄ RGB ⇄ HSL com suporte a teclado), Contrast Checker WCAG 2.1 (AA/AAA) e Gerador de Gradientes CSS (linear/radial).
- **Ferramentas:** Gerador de snippet de validação de e-mail corporativo e **Design Mode** (`document.designMode`) na aba ativa.
- **Lex Note:** página dedicada em 2 colunas com editor rico **Quill 2**, sanitização **DOMPurify**, busca em tempo real, autosave e backup JSON.
- **Produtividade:** atalho global `Ctrl+Shift+2`, Command Palette (`Ctrl+K` ou `/`), atalhos `1–5` e memória da última rota aberta.

---

## 🛠️ Stack

- **WXT** (Vite) + **Vue 3** (`<script setup>`) + **TypeScript**
- **Pinia** + **Vue Router** (`createWebHashHistory`)
- **Tailwind CSS v4** + tokens CSS próprios
- **Lucide Vue Next**, **Fontsource** (Montserrat, JetBrains Mono) — 100% empacotados localmente
- **Quill 2**, **DOMPurify**
- **Vitest** + **@vue/test-utils** + **ESLint** + **Prettier**

---

## 🚀 Desenvolvimento e Build

```bash
npm install
npm run dev        # inicia em modo desenvolvimento com HMR
npm run typecheck  # verificação TypeScript (vue-tsc)
npm run lint       # ESLint
npm test           # testes unitários e de componentes (Vitest)
npm run build      # gera a extensão em .output/chrome-mv3/
npm run zip        # gera o pacote .zip para Chrome Web Store
```

### Carregar no navegador (Modo Desenvolvedor)
1. Rode `npm run build`.
2. Acesse `chrome://extensions/` e ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta `.output/chrome-mv3`.

---

## 🛡️ Permissões (Privilégio Mínimo)

| Permissão | Uso |
| :--- | :--- |
| `storage` | Salvar notas, favoritos, preferências e sites autorizados localmente. |
| `activeTab` | Ler URL e DOM da aba ativa apenas quando você abre ou aciona o Lex. |
| `scripting` | Detectar WordPress, alternar Design Mode, instalar/destacar plugins e registrar o Tool Island. |
| `clipboardWrite` | Copiar cores, CSS, versículos e snippets para a área de transferência. |
| `host_permissions` (`https://bible-api.com/*`) | Carregar o versículo do dia. |
| `optional_host_permissions` (`<all_urls>`) | Solicitado sob demanda para ativar o Tool Island e a checagem do plugin Redirection no `wp-admin`. |

Consulte [docs/PRIVACY.md](docs/PRIVACY.md), [docs/DECISIONS.md](docs/DECISIONS.md) e [docs/MIGRATION.md](docs/MIGRATION.md) para mais detalhes.

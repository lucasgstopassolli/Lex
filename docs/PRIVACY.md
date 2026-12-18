# Política de Privacidade — Extensão Lex

**Última atualização:** 2026-12-17

## 1. Coleta e armazenamento de dados
O **Lex** armazena todos os dados do usuário **exclusivamente no dispositivo local** (via `chrome.storage.local`):
- Versículos favoritos;
- Notas criadas no Lex Note;
- Preferências da interface (última rota visitada, estado do Design Mode, sites autorizados para o Tool Island).

**Nenhum dado pessoal, histórico de navegação, credencial ou conteúdo de página é coletado, vendido ou enviado a servidores do desenvolvedor.**

## 2. Comunicação de rede
A extensão realiza apenas as seguintes requisições:
1. **`https://bolls.life/`** (e fallback **`https://bible-api.com/`**): busca um versículo bíblico aleatório (tradução Almeida — ARA) ao abrir a aba Início.
2. **Site WordPress ativo (apenas mediante ação e autorização explícita do usuário)**: ao usar as ferramentas de detecção/redirecionamento 301 em um site WordPress em que você já está autenticado, a extensão consulta o painel `wp-admin` e a REST API do plugin *Redirection* do próprio site.

## 3. Permissões utilizadas
- **`storage`**: salvar favoritos, notas e preferências localmente.
- **`activeTab`**: ler a URL e o DOM da aba ativa somente quando você abre o Lex ou aciona uma ferramenta.
- **`scripting`**: executar a detecção de WordPress, ativar/desativar o Design Mode, destacar/instalar plugins e injetar o Tool Island nos sites autorizados.
- **`clipboardWrite`**: copiar cores, CSS, versículos e snippets de validação para a área de transferência.
- **`host_permissions` (`https://bible-api.com/*`)**: carregar versículos diários.
- **`optional_host_permissions` (`<all_urls>`)**: solicitado sob demanda, mediante clique do usuário, para habilitar recursos avançados no `wp-admin` (como o Tool Island e a verificação do plugin Redirection).

## 4. Contato
Para dúvidas ou solicitações sobre privacidade, abra uma issue no repositório oficial do projeto Lex.

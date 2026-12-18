import type { ToastVariant } from '@/types/models';

export interface AlertDefinition {
  variant: ToastVariant;
  title?: string;
  message: string;
  durationMs: number;
}

export const alerts = {
  copyContent: {
    variant: 'success',
    title: 'Conteúdo copiado!',
    message: 'Disponível na área de transferência.',
    durationMs: 2200,
  },
  copyContentMask: {
    variant: 'success',
    title: 'Validador copiado!',
    message: 'Cole em: JavaScript antes do </body>.',
    durationMs: 2600,
  },
  waitRedirect: {
    variant: 'loading',
    title: 'Aguarde!',
    message: 'Redirect sendo realizado...',
    durationMs: 0,
  },
  redirectSuccess: {
    variant: 'success',
    title: 'Redirect 301 criado!',
    message: 'A página do Redirection foi atualizada.',
    durationMs: 3000,
  },
  redirectError: {
    variant: 'error',
    title: 'Erro ao criar redirect',
    message: 'Verifique se você está autenticado no wp-admin.',
    durationMs: 4000,
  },
  searchPlugin: {
    variant: 'loading',
    title: 'Aguarde!',
    message: 'Plugin sendo encontrado...',
    durationMs: 0,
  },
  downloadPlugin: {
    variant: 'loading',
    title: 'Aguarde!',
    message: 'Plugin sendo instalado...',
    durationMs: 0,
  },
  downloadWordpress: {
    variant: 'info',
    title: 'Download iniciado',
    message: 'Baixando a versão mais recente do WordPress...',
    durationMs: 3000,
  },
  designModeActive: {
    variant: 'success',
    title: 'Design mode ativado!',
    message: 'Edite a página como quiser.',
    durationMs: 2200,
  },
  designModeInactive: {
    variant: 'info',
    title: 'Design mode desativado',
    message: 'A edição livre da página foi encerrada.',
    durationMs: 2000,
  },
  emptyContent: {
    variant: 'error',
    message: 'Não está esquecendo nada?',
    durationMs: 3000,
  },
  fillTitle: {
    variant: 'error',
    title: 'Campo obrigatório!',
    message: 'Preencha o título da nota.',
    durationMs: 3000,
  },
  fillSelectorField: {
    variant: 'error',
    title: 'Campo obrigatório!',
    message: 'Preencha o nome do campo.',
    durationMs: 3000,
  },
  domainNotAvailable: {
    variant: 'error',
    title: 'Domínio indisponível',
    message: 'Não foi possível identificar a URL da aba.',
    durationMs: 4000,
  },
  noActiveTab: {
    variant: 'error',
    title: 'Aba ativa não encontrada',
    message: 'Tente novamente.',
    durationMs: 3000,
  },
  unexpectedError: {
    variant: 'error',
    title: 'Algo deu errado',
    message: 'Tente novamente em instantes.',
    durationMs: 4000,
  },
  downloadLinkNotFound: {
    variant: 'error',
    title: 'Link não encontrado',
    message: 'Não foi possível localizar o botão de download.',
    durationMs: 4000,
  },
  invalidUrl: {
    variant: 'error',
    title: 'URL inválida',
    message: 'Verifique o link retornado e tente novamente.',
    durationMs: 4000,
  },
  fillBothRedirectFields: {
    variant: 'error',
    title: 'Campos obrigatórios',
    message: 'Preencha URL de origem e destino.',
    durationMs: 3000,
  },
  codeCopyError: {
    variant: 'error',
    title: 'Erro ao copiar código',
    message: 'Tente novamente.',
    durationMs: 3000,
  },
  permissionDenied: {
    variant: 'warning',
    title: 'Permissão não concedida',
    message: 'Autorize o acesso ao site para usar este recurso.',
    durationMs: 3500,
  },
  permissionGranted: {
    variant: 'success',
    title: 'Site autorizado!',
    message: 'Recursos avançados do WordPress habilitados.',
    durationMs: 2500,
  },
  storageCleared: {
    variant: 'success',
    title: 'Dados limpos',
    message: 'As preferências e dados locais foram redefinidos.',
    durationMs: 2500,
  },
  notesExported: {
    variant: 'success',
    title: 'Notas exportadas',
    message: 'Arquivo JSON gerado com sucesso.',
    durationMs: 2500,
  },
  notesImported: {
    variant: 'success',
    title: 'Notas importadas',
    message: 'Suas anotações foram restauradas.',
    durationMs: 2500,
  },
  notesImportError: {
    variant: 'error',
    title: 'Erro na importação',
    message: 'O arquivo selecionado não é um JSON válido de notas.',
    durationMs: 3500,
  },
  pluginActivated: {
    variant: 'success',
    title: 'Plugin ativado',
    message: 'Status atualizado no WordPress.',
    durationMs: 2200,
  },
  pluginDeactivated: {
    variant: 'info',
    title: 'Plugin desativado',
    message: 'Status atualizado no WordPress.',
    durationMs: 2200,
  },
  pluginDeleted: {
    variant: 'success',
    title: 'Plugin excluído',
    message: 'Plugin removido do WordPress.',
    durationMs: 2500,
  },
  pluginActionError: {
    variant: 'error',
    title: 'Falha na ação',
    message: 'Verifique se você ainda está logado como administrador no wp-admin.',
    durationMs: 3500,
  },
} satisfies Record<string, AlertDefinition>;

export type AlertKey = keyof typeof alerts;

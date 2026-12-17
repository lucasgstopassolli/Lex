import type { PluginCatalogItem } from '@/types/models';

export const pluginsCatalog: PluginCatalogItem[] = [
  {
    slug: 'elementor',
    name: 'Elementor Website Builder – Mais do que apenas um construtor de páginas',
    searchName: 'Elementor Website Builder',
    description:
      'O construtor de sites Elementor tem tudo: construtor de páginas do tipo arrastar e soltar, design perfeito em pixels, edição responsiva para dispositivos móveis e muito mais. Comece agora mesmo!',
    wordpressSelector: '.plugin-card-elementor',
    category: 'builder',
    accent: '#92003B',
    initials: 'EL',
  },
  {
    slug: 'wp-seopress',
    name: 'SEOPress – On-site SEO',
    searchName: 'SEOPress – On-site SEO',
    description:
      'SEOPress, um plugin de SEO tudo-em-um para WordPress, simples, rápido e poderoso. Alcance posições mais altas nos mecanismos de busca, totalmente white label. Agora com IA.',
    wordpressSelector: '.plugin-card-wp-seopress',
    category: 'seo',
    accent: '#4E21E7',
    initials: 'SP',
  },
  {
    slug: 'seo-by-rank-math',
    name: 'Rank Math SEO – Ferramentas de SEO com IA para dominar as classificações de SEO',
    searchName: 'Rank Math SEO',
    description:
      'O Rank Math SEO é o melhor plugin de SEO para WordPress, com os recursos de muitas ferramentas de SEO e SEO com IA em um único pacote, para ajudar a multiplicar seu tráfego de SEO.',
    wordpressSelector: '.plugin-card-seo-by-rank-math',
    category: 'seo',
    accent: '#6E56CF',
    initials: 'RM',
  },
  {
    slug: 'classic-editor',
    name: 'Editor clássico',
    description:
      "Ativar o editor 'clássico' anterior e o estilo antigo da tela Editar Post com TinyMCE, Meta Boxes, etc. Suporta todos os plugins que estendem esta tela.",
    wordpressSelector: '.plugin-card-classic-editor',
    category: 'editor',
    accent: '#2271B1',
    initials: 'EC',
  },
  {
    slug: 'redirection',
    name: 'Redirection',
    description:
      'Gerencie redirecionamentos 301, monitore erros 404 e melhore seu site, sem precisar entender de Apache ou Nginx.',
    wordpressSelector: '.plugin-card-redirection',
    category: 'seo',
    accent: '#2F80ED',
    initials: 'RD',
  },
  {
    slug: 'all-in-one-wp-migration',
    name: 'All-in-One WP Migração e Backup',
    description:
      'Mais de 60 milhões de sites confiam: o padrão-ouro para migrações, backups e transferências de sites WordPress desde 2013.',
    wordpressSelector: '.plugin-card-all-in-one-wp-migration',
    category: 'migration',
    accent: '#3B82F6',
    initials: 'AI',
  },
  {
    slug: 'litespeed-cache',
    name: 'LiteSpeed Cache',
    description:
      'Tudo em um: aceleração imbatível, melhoria no PageSpeed, armazenamento em cache, otimização de imagem/CSS/JS e muito mais...',
    wordpressSelector: '.plugin-card-litespeed-cache',
    category: 'performance',
    accent: '#10B981',
    initials: 'LS',
  },
  {
    slug: 'insert-headers-and-footers',
    name: 'WPCode – Insert Headers and Footers + snippets de código personalizados',
    description:
      'Adicione facilmente snippets de código no WordPress. Insira scripts de cabeçalho e rodapé, adicione trechos de código PHP com lógica condicional, insira código de pixel de anúncios e muito mais.',
    wordpressSelector: '.plugin-card-insert-headers-and-footers',
    category: 'utility',
    accent: '#6366F1',
    initials: 'WC',
  },
  {
    slug: 'duplicate-page',
    name: 'Duplicar página',
    description:
      'Duplique posts, páginas e posts customizados facilmente com um simples click.',
    wordpressSelector: '.plugin-card-duplicate-page',
    category: 'utility',
    accent: '#0EA5E9',
    initials: 'DP',
  },
  {
    slug: 'enable-media-replace',
    name: 'Enable Media Replace',
    description:
      'Substitua facilmente qualquer imagem/arquivo anexado apenas enviando um novo arquivo na visualização de edição da Biblioteca de Mídia — um verdadeiro salva-tempo!',
    wordpressSelector: '.plugin-card-enable-media-replace',
    category: 'utility',
    accent: '#14B8A6',
    initials: 'MR',
  },
  {
    slug: 'better-search-replace',
    name: 'Better Search Replace',
    description:
      'Um plugin simples para atualizar URLs ou outro texto em um banco de dados.',
    wordpressSelector: '.plugin-card-better-search-replace',
    category: 'migration',
    accent: '#F59E0B',
    initials: 'BS',
  },
  {
    slug: 'wordfence',
    name: 'Wordfence Security – Firewall, Malware Scan, and Login Security',
    description:
      'Firewall, verificador de malware, autenticação em dois fatores e recursos de segurança completos, com o suporte da nossa equipe 24 horas. Priorize a segurança com o Wordfence.',
    wordpressSelector: '.plugin-card-wordfence',
    category: 'security',
    accent: '#00709E',
    initials: 'WF',
  },
  {
    slug: 'export-media-with-selected-content',
    name: 'Export media with selected content',
    description:
      'Exporte seus dados com todos os anexos relevantes incluídos automaticamente.',
    wordpressSelector: '.plugin-card-export-media-with-selected-content',
    category: 'migration',
    accent: '#8B5CF6',
    initials: 'EM',
  },
  {
    slug: 'safe-svg',
    name: 'Safe SVG',
    description:
      'Permita o envio de arquivos SVG e sanitize-os para impedir vulnerabilidades XML/SVG no seu site WordPress.',
    wordpressSelector: '.plugin-card-safe-svg',
    category: 'security',
    accent: '#EC4899',
    initials: 'SV',
  },
  {
    slug: 'kk-star-ratings',
    name: 'kk Star Ratings – Rate Post & Collect User Feedbacks',
    description:
      'O kk Star Ratings permite que os visitantes do blog se envolvam e interajam de forma mais eficaz com seu site, avaliando as postagens.',
    wordpressSelector: '.plugin-card-kk-star-ratings',
    category: 'utility',
    accent: '#EAB308',
    initials: 'KK',
  },
];

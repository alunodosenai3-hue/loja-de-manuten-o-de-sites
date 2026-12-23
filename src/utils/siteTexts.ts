import type { SiteTexts, StoreData } from '../types/store.ts';

export const DEFAULT_SITE_TEXTS: SiteTexts = {
  // Home - Blog
  homeBlogTitle: 'Blog Digital',
  homeBlogSubtitle: 'Dicas de criação de sites, manutenção preventiva, novidades e panfletagem digital.',
  homeBlogViewAllButton: 'Ver todos os artigos',
  homeBlogReadMoreLink: 'Ler artigo',

  // Home - Sobre Nós
  homeAboutButtonText: 'Ler história completa',

  // Home - Contato
  homeContactTitle: 'Fale Conosco',
  homeContactSubtitle: 'Solicite orçamento para criação de sites, manutenção técnica ou panfletagem digital.',
  homeContactButtonText: 'Página de contatos e formulário',

  // Página Blog
  blogPageTitle: 'Blog Digital',
  blogPageSubtitle: 'Artigos, guias técnicos, novidades e dicas de criação de sites, manutenção e panfletagem digital.',
  blogCardButtonText: 'Ler artigo completo',
  blogBackButtonText: 'Voltar para todos os artigos',
  blogShareButtonText: 'Compartilhar',

  // Página Sobre Nós
  aboutHistoryTitle: 'Nossa Trajetória',
  aboutProcessTitle: 'Como Trabalhamos',
  aboutAdditionalTitle: 'Informações Adicionais',
  aboutPrimaryButtonText: 'Solicitar orçamento',
  aboutSecondaryButtonText: 'Ver vitrine de serviços',

  // Página Contatos
  contactPageTitle: 'Contatos',
  contactPageSubtitle: 'Canais diretos de atendimento e formulário para orçamento.',
  contactInfoTitle: 'Informações de Atendimento',
  contactSocialTitle: 'Redes Sociais',
  contactFormTitle: 'Enviar Mensagem',
  contactFormSubtitle: 'Sua mensagem fica registrada com segurança para leitura no painel administrativo.',
  contactFormSubmitText: 'Enviar mensagem',

  // Catálogo / Categorias / Serviços
  priceOnRequestShort: 'Sob consulta',
  priceOnRequestDetail: 'Valor sob consulta diretamente com nossa equipe ou pelo link de contratação.',
  priceLabel: 'Valor informado',
  shareProductButtonText: 'Compartilhar serviço',
  relatedProductsPrefix: 'Mais em',
  categorySearchPlaceholderPrefix: 'Buscar em',
  categoryLoadMoreButton: 'Carregar mais serviços',
  categoryItemSingular: 'serviço disponível',
  categoryItemPlural: 'serviços disponíveis',

  // Rodapé
  footerNavigationTitle: 'Navegação',
  footerContactTitle: 'Atendimento e Contato',
  footerSocialTitle: 'Redes Sociais',
  footerAdminLinkText: 'Acesso administrativo',
};

export function getSiteTexts(store?: Pick<StoreData, 'siteTexts'> | null): SiteTexts {
  const custom = store?.siteTexts;
  if (!custom) return { ...DEFAULT_SITE_TEXTS };

  const merged: SiteTexts = { ...DEFAULT_SITE_TEXTS };
  (Object.keys(DEFAULT_SITE_TEXTS) as Array<keyof SiteTexts>).forEach((key) => {
    const val = custom[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      merged[key] = val;
    }
  });
  return merged;
}

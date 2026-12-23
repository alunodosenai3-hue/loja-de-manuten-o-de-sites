import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import type { Category, SiteTexts, StoreData } from '../../types/store';
import { DEFAULT_SITE_TEXTS, getSiteTexts } from '../../utils/siteTexts';

interface SiteTextsEditorProps {
  store: StoreData;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
}

interface FieldSpec {
  key: keyof SiteTexts;
  label: string;
  multiline?: boolean;
  span2?: boolean;
}

interface SectionSpec {
  id: string;
  title: string;
  description: string;
  fields: FieldSpec[];
}

const SECTIONS: SectionSpec[] = [
  {
    id: 'home-blog',
    title: 'Página Inicial — Bloco do Blog',
    description: 'Título, subtítulo e links da seção de artigos exibida na Home.',
    fields: [
      { key: 'homeBlogTitle', label: 'Título da seção' },
      { key: 'homeBlogViewAllButton', label: 'Texto do link "Ver todos"' },
      { key: 'homeBlogSubtitle', label: 'Subtítulo da seção', multiline: true, span2: true },
      { key: 'homeBlogReadMoreLink', label: 'Texto do link em cada cartão de artigo' },
    ],
  },
  {
    id: 'home-about',
    title: 'Página Inicial — Bloco Sobre Nós',
    description: 'O título, subtítulo, texto e foto ficam na aba "Sobre Nós". Aqui você edita o botão.',
    fields: [{ key: 'homeAboutButtonText', label: 'Texto do botão de leitura completa' }],
  },
  {
    id: 'home-contact',
    title: 'Página Inicial — Bloco Fale Conosco',
    description: 'Título, subtítulo e botão da área de contato exibida no final da Home.',
    fields: [
      { key: 'homeContactTitle', label: 'Título da seção' },
      { key: 'homeContactButtonText', label: 'Texto do botão para a página de contatos' },
      { key: 'homeContactSubtitle', label: 'Subtítulo da seção', multiline: true, span2: true },
    ],
  },
  {
    id: 'blog-page',
    title: 'Página do Blog (Listagem e Artigo)',
    description: 'Cabeçalho da página /blog e rótulos dos botões nos artigos.',
    fields: [
      { key: 'blogPageTitle', label: 'Título principal da página Blog' },
      { key: 'blogCardButtonText', label: 'Texto do link no cartão do artigo' },
      { key: 'blogPageSubtitle', label: 'Subtítulo da página Blog', multiline: true, span2: true },
      { key: 'blogBackButtonText', label: 'Botão de voltar ao Blog' },
      { key: 'blogShareButtonText', label: 'Botão de compartilhar artigo' },
    ],
  },
  {
    id: 'about-page',
    title: 'Página Sobre Nós',
    description: 'Títulos dos blocos internos e botões exibidos na página /sobre.',
    fields: [
      { key: 'aboutHistoryTitle', label: 'Título do bloco "Nossa Trajetória"' },
      { key: 'aboutProcessTitle', label: 'Título do bloco "Como Trabalhamos"' },
      { key: 'aboutAdditionalTitle', label: 'Título do bloco "Informações Adicionais"' },
      { key: 'aboutPrimaryButtonText', label: 'Texto do botão principal' },
      { key: 'aboutSecondaryButtonText', label: 'Texto do botão secundário' },
    ],
  },
  {
    id: 'contact-page',
    title: 'Página de Contatos e Formulário',
    description: 'Títulos, subtítulos e botão de envio da página /contatos.',
    fields: [
      { key: 'contactPageTitle', label: 'Título principal da página' },
      { key: 'contactInfoTitle', label: 'Título do bloco de informações' },
      { key: 'contactPageSubtitle', label: 'Subtítulo da página', multiline: true, span2: true },
      { key: 'contactSocialTitle', label: 'Título do bloco de redes sociais' },
      { key: 'contactFormTitle', label: 'Título do formulário' },
      { key: 'contactFormSubtitle', label: 'Subtítulo do formulário', multiline: true, span2: true },
      { key: 'contactFormSubmitText', label: 'Texto do botão enviar mensagem' },
    ],
  },
  {
    id: 'catalog',
    title: 'Catálogo, Categorias e Serviços',
    description: 'Rótulos de preço, compartilhamento, busca, contadores e paginação.',
    fields: [
      { key: 'priceLabel', label: 'Rótulo acima do preço' },
      { key: 'priceOnRequestShort', label: 'Texto sem preço (no cartão)' },
      { key: 'priceOnRequestDetail', label: 'Texto sem preço (página de detalhes)', multiline: true, span2: true },
      { key: 'shareProductButtonText', label: 'Botão compartilhar serviço' },
      { key: 'relatedProductsPrefix', label: 'Prefixo de relacionados (ex.: "Mais em")' },
      { key: 'categorySearchPlaceholderPrefix', label: 'Prefixo da busca (ex.: "Buscar em")' },
      { key: 'categoryLoadMoreButton', label: 'Botão carregar mais na categoria' },
      { key: 'categoryItemSingular', label: 'Contador no singular (ex.: "serviço disponível")' },
      { key: 'categoryItemPlural', label: 'Contador no plural (ex.: "serviços disponíveis")' },
    ],
  },
  {
    id: 'footer',
    title: 'Títulos e Links Fixos do Rodapé',
    description: 'Títulos das colunas e texto do link administrativo no rodapé.',
    fields: [
      { key: 'footerNavigationTitle', label: 'Título da coluna de navegação' },
      { key: 'footerContactTitle', label: 'Título da coluna de contato' },
      { key: 'footerSocialTitle', label: 'Título da coluna de redes sociais' },
      { key: 'footerAdminLinkText', label: 'Texto do link de acesso administrativo' },
    ],
  },
];

export function SiteTextsEditor({ store, saving, onSaveStore }: SiteTextsEditorProps) {
  const [texts, setTexts] = useState<SiteTexts>(() => getSiteTexts(store));
  const [categoriesDraft, setCategoriesDraft] = useState<Category[]>(store.categories);

  useEffect(() => {
    setTexts(getSiteTexts(store));
  }, [store.siteTexts]);

  useEffect(() => {
    setCategoriesDraft(store.categories);
  }, [store.categories]);

  const sortedCategories = [...categoriesDraft].sort((a, b) => a.displayOrder - b.displayOrder);

  const updateCategoryField = (
    id: string,
    field: 'name' | 'description' | 'viewMoreButtonText',
    value: string,
  ) => {
    setCategoriesDraft((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, [field]: value } : cat)),
    );
  };

  const resetSection = (section: SectionSpec) => {
    setTexts((prev) => {
      const next = { ...prev };
      section.fields.forEach((f) => {
        next[f.key] = DEFAULT_SITE_TEXTS[f.key];
      });
      return next;
    });
  };

  const handleSaveAll = () => {
    void onSaveStore(
      {
        ...store,
        categories: categoriesDraft,
        siteTexts: texts,
      },
      'Todos os textos, títulos, subtítulos e botões foram salvos e atualizados na loja.',
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Textos e Botões do Site</h2>
          <p className="text-sm text-[#5A5248]">
            Edite todos os títulos, subtítulos, descrições de categorias e rótulos de botões exibidos na loja sem mexer no código.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold shrink-0"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Salvando...' : 'Salvar todos os textos'}</span>
        </button>
      </div>

      {/* Category Titles, Subtitles & View More Buttons (inline!) */}
      <section className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-5">
        <div className="border-b border-[#E8DFD1] pb-3">
          <h3 className="font-display text-lg font-bold text-[#1F1C18]">
            Categorias na Home e na Vitrine (título, subtítulo e botão)
          </h3>
          <p className="text-xs text-[#6E6559] mt-1">
            Edite aqui textos como &ldquo;Criação de Sites&rdquo;, &ldquo;Sites profissionais, landing pages...&rdquo; e o botão &ldquo;Ver mais serviços&rdquo;.
          </p>
        </div>

        <div className="space-y-4">
          {sortedCategories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`txt-cat-name-${cat.id}`} className="block text-xs font-medium text-[#1F1C18] mb-1">
                    Título da categoria
                  </label>
                  <input
                    id={`txt-cat-name-${cat.id}`}
                    type="text"
                    value={cat.name}
                    onChange={(e) => updateCategoryField(cat.id, 'name', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`txt-cat-btn-${cat.id}`} className="block text-xs font-medium text-[#1F1C18] mb-1">
                    Texto do botão &ldquo;Ver mais&rdquo;
                  </label>
                  <input
                    id={`txt-cat-btn-${cat.id}`}
                    type="text"
                    value={cat.viewMoreButtonText}
                    onChange={(e) => updateCategoryField(cat.id, 'viewMoreButtonText', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor={`txt-cat-desc-${cat.id}`} className="block text-xs font-medium text-[#1F1C18] mb-1">
                  Subtítulo / descrição da categoria (exibido na Home e na página da categoria)
                </label>
                <textarea
                  id={`txt-cat-desc-${cat.id}`}
                  rows={2}
                  value={cat.description}
                  onChange={(e) => updateCategoryField(cat.id, 'description', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* All global storefront text sections */}
      {SECTIONS.map((section) => (
        <section key={section.id} className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8DFD1] pb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F1C18]">{section.title}</h3>
              <p className="text-xs text-[#6E6559] mt-0.5">{section.description}</p>
            </div>
            <button
              type="button"
              onClick={() => resetSection(section)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] hover:bg-[#F7F3EC] text-xs font-medium text-[#4A433A] shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restaurar padrão</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {section.fields.map((field) => (
              <div key={field.key} className={field.span2 ? 'sm:col-span-2' : ''}>
                <label htmlFor={`st-${field.key}`} className="block text-xs font-medium text-[#1F1C18] mb-1">
                  {field.label}
                </label>
                {field.multiline ? (
                  <textarea
                    id={`st-${field.key}`}
                    rows={2}
                    value={texts[field.key]}
                    onChange={(e) => setTexts({ ...texts, [field.key]: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                  />
                ) : (
                  <input
                    id={`st-${field.key}`}
                    type="text"
                    value={texts[field.key]}
                    onChange={(e) => setTexts({ ...texts, [field.key]: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="flex justify-end pb-4">
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Salvando...' : 'Salvar todos os textos'}</span>
        </button>
      </div>
    </div>
  );
}

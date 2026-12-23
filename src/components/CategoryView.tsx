import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { Category, Product, StoreData } from '../types/store';
import { ProductCard } from './ProductCard';
import { getSiteTexts } from '../utils/siteTexts';

interface CategoryViewProps {
  store: StoreData;
  categorySlug: string;
  onNavigate: (path: string) => void;
  onUnconfiguredAction: (product: Product) => void;
}

export function CategoryView({
  store,
  categorySlug,
  onNavigate,
  onUnconfiguredAction,
}: CategoryViewProps) {
  const category: Category | undefined = store.categories.find(
    (c) => c.active && c.slug === categorySlug,
  );
  const [search, setSearch] = useState('');
  const pageSize = store.settings.itemsPerCategoryPage || 9;
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const texts = getSiteTexts(store);

  const filteredProducts = useMemo(() => {
    if (!category) return [];
    const term = search.trim().toLowerCase();
    return store.products
      .filter((p) => p.active && p.categoryId === category.id)
      .filter((p) => {
        if (!term) return true;
        return (
          p.name.toLowerCase().includes(term) ||
          p.shortDescription.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [category, store.products, search]);

  if (!category) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#1F1C18]">Categoria não encontrada</h1>
        <p className="text-sm text-[#5A5248]">
          Esta categoria pode estar inativa ou não existir no catálogo atual.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para a Home</span>
        </button>
      </div>
    );
  }

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleProducts.length < filteredProducts.length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <nav aria-label="Caminho de navegação" className="text-xs text-[#6E6559] flex items-center gap-2">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="hover:text-[#0284C7]"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-[#1F1C18] font-medium">{category.name}</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#E8DFD1]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1C18]">
            {category.name}
          </h1>
          {category.description && (
            <p className="mt-2 text-base text-[#5A5248] max-w-2xl">
              {category.description}
            </p>
          )}
          <p className="mt-2 text-xs text-[#6E6559] tabular-nums">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? texts.categoryItemSingular : texts.categoryItemPlural}
          </p>
        </div>

        <div className="w-full md:w-72">
          <label htmlFor="category-search" className="sr-only">
            Buscar em {category.name}
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E6559] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="category-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(pageSize);
              }}
              placeholder={`${texts.categorySearchPlaceholderPrefix} ${category.name}...`}
              className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-[#E8DFD1] bg-white text-sm text-[#1F1C18] focus:border-[#0284C7]"
            />
          </div>
        </div>
      </div>

      {/* Category tabs for quick switching */}
      <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="Outras categorias">
        {store.categories
          .filter((c) => c.active)
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSearch('');
                setVisibleCount(pageSize);
                onNavigate(`/categoria/${cat.slug}`);
              }}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                cat.slug === category.slug
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#F7F3EC] text-[#4A433A] hover:bg-[#FEF3C7]'
              }`}
            >
              {cat.name}
            </button>
          ))}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-[#F7F3EC]/70 p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#1F1C18]">
            Nenhum produto encontrado
          </p>
          <p className="text-sm text-[#5A5248]">
            {search
              ? 'Tente limpar a busca para visualizar todos os serviços desta categoria.'
              : 'Cadastre serviços nesta categoria pelo painel administrativo.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={category.name}
                contact={store.contact}
                settings={store.settings}
                siteTexts={texts}
                onOpenProduct={(slug) => onNavigate(`/produto/${slug}`)}
                onUnconfiguredAction={onUnconfiguredAction}
              />
            ))}
          </div>

          {hasMore && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + pageSize)}
                className="px-6 py-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm transition-colors"
              >
                {texts.categoryLoadMoreButton}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

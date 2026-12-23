import { ExternalLink, MessageCircle } from 'lucide-react';
import type { ContactConfig, GeneralSettings, Product, SiteTexts } from '../types/store';
import { SafeImage } from './SafeImage';
import { formatProductPrice, resolveProductAction } from '../utils/storeHelpers';
import { DEFAULT_SITE_TEXTS } from '../utils/siteTexts';

interface ProductCardProps {
  product: Product;
  categoryName?: string;
  contact: ContactConfig;
  settings: GeneralSettings;
  siteTexts?: SiteTexts;
  onOpenProduct: (slug: string) => void;
  onUnconfiguredAction: (product: Product) => void;
}

export function ProductCard({
  product,
  categoryName,
  contact,
  settings,
  siteTexts,
  onOpenProduct,
  onUnconfiguredAction,
}: ProductCardProps) {
  const action = resolveProductAction(product, contact, settings);
  const formattedPrice = formatProductPrice(product);
  const productPath = `/produto/${product.slug}`;
  const priceOnRequest = siteTexts?.priceOnRequestShort || DEFAULT_SITE_TEXTS.priceOnRequestShort;
  const hasStockInfo = typeof product.stock === 'number';
  const outOfStock = hasStockInfo && (product.stock ?? 0) <= 0;

  return (
    <article className="group flex flex-col bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <a
        href={productPath}
        onClick={(e) => {
          e.preventDefault();
          onOpenProduct(product.slug);
        }}
        className="block relative aspect-[4/3] bg-[#F7F3EC] overflow-hidden"
      >
        <SafeImage
          src={product.imageUrl}
          mobileSrc={product.mobileImageUrl}
          alt={product.imageAlt || product.name}
          fallbackTitle={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </a>

      <div className="flex flex-col flex-1 p-5">
        {categoryName && (
          <p className="text-xs font-medium text-[#0284C7] mb-1">
            {categoryName}
            {product.isDemo ? ' · Modelo demonstrativo' : ''}
          </p>
        )}

        <h3 className="font-display text-lg font-semibold text-[#1F1C18] leading-snug">
          <a
            href={productPath}
            onClick={(e) => {
              e.preventDefault();
              onOpenProduct(product.slug);
            }}
            className="hover:text-[#0284C7] transition-colors"
          >
            {product.name}
          </a>
        </h3>

        {product.shortDescription && (
          <p className="mt-2 text-sm text-[#5A5248] leading-relaxed line-clamp-3 flex-1">
            {product.shortDescription}
          </p>
        )}

        <div className="mt-4 pt-4 border-t border-[#E8DFD1]/70 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {formattedPrice ? (
              <span className="text-base font-bold text-[#1F1C18] tabular-nums block">
                {formattedPrice}
              </span>
            ) : (
              <span className="text-xs text-[#6E6559] block">{priceOnRequest}</span>
            )}
            {hasStockInfo && (
              <span className={`text-[11px] tabular-nums ${outOfStock ? 'text-red-700 font-medium' : 'text-[#6E6559]'}`}>
                {outOfStock ? 'Esgotado' : `${product.stock} em estoque`}
              </span>
            )}
          </div>

          {action.configured ? (
            <a
              href={action.href}
              target={action.external ? '_blank' : undefined}
              rel={action.external ? 'noopener noreferrer' : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                product.buttonType === 'whatsapp'
                  ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
                  : 'bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18]'
              }`}
            >
              {product.buttonType === 'whatsapp' ? (
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{product.buttonText || 'Comprar'}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onUnconfiguredAction(product)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] transition-colors"
            >
              {product.buttonType === 'whatsapp' ? (
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{product.buttonText || 'Comprar'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

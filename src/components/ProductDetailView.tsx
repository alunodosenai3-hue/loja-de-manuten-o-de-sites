import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Share2,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { Order, Product, StoreData } from '../types/store';
import { SafeImage } from './SafeImage';
import { formatPriceCents, formatProductPrice, resolveProductAction } from '../utils/storeHelpers';
import { getSiteTexts } from '../utils/siteTexts';
import { apiFetch } from '../utils/api';

interface ProductDetailViewProps {
  store: StoreData;
  productSlug: string;
  onNavigate: (path: string) => void;
  onUnconfiguredAction: (product: Product) => void;
  onOrderCreated?: () => void;
}

export function ProductDetailView({
  store,
  productSlug,
  onNavigate,
  onUnconfiguredAction,
  onOrderCreated,
}: ProductDetailViewProps) {
  const [copied, setCopied] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const texts = getSiteTexts(store);

  const product = store.products.find((p) => p.active && p.slug === productSlug);
  const category = product
    ? store.categories.find((c) => c.id === product.categoryId)
    : undefined;

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#1F1C18]">Produto não encontrado</h1>
        <p className="text-sm text-[#5A5248]">
          Este serviço pode ter sido desativado ou removido do catálogo.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar à loja</span>
        </button>
      </div>
    );
  }

  const action = resolveProductAction(product, store.contact, store.settings);
  const formattedPrice = formatProductPrice(product);
  const stockCount = typeof product.stock === 'number' ? product.stock : null;
  const outOfStock = stockCount !== null && stockCount <= 0;

  const related = store.products
    .filter((p) => p.active && p.categoryId === product.categoryId && p.id !== product.id)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 3);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: product.shortDescription || product.name,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleOrderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOrderError('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ productId: product.id, quantity }],
          customerName,
          customerEmail,
          customerPhone,
          notes,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        order?: Order;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setOrderError(data.error || 'Não foi possível registrar seu pedido.');
      } else {
        setCreatedOrder(data.order);
        setCustomerName('');
        setCustomerEmail('');
        setCustomerPhone('');
        setNotes('');
        setQuantity(1);
        onOrderCreated?.();
      }
    } catch {
      setOrderError('Erro de comunicação com o servidor ao enviar o pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <nav aria-label="Caminho de navegação" className="text-xs text-[#6E6559] flex flex-wrap items-center gap-2">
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
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <a
              href={`/categoria/${category.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/categoria/${category.slug}`);
              }}
              className="hover:text-[#0284C7]"
            >
              {category.name}
            </a>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="text-[#1F1C18] font-medium">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Image Gallery Left */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC]">
            <SafeImage
              src={product.imageUrl}
              mobileSrc={product.mobileImageUrl}
              alt={product.imageAlt || product.name}
              fallbackTitle={product.name}
              className="w-full h-full object-cover"
              loading="eager"
            />
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E8DFD1] p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#0284C7] font-semibold">
              {category && <span>{category.name}</span>}
              {product.isDemo && (
                <>
                  {category && <span aria-hidden="true">·</span>}
                  <span className="text-[#6E6559] font-normal">Modelo demonstrativo</span>
                </>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#1F1C18] leading-tight text-balance">
              {product.name}
            </h1>
          </div>

          <div className="py-3 border-y border-[#E8DFD1]/80 flex items-end justify-between gap-4">
            <div>
              {formattedPrice ? (
                <>
                  <p className="text-xs text-[#6E6559]">{texts.priceLabel}</p>
                  <p className="text-2xl font-bold text-[#1F1C18] tabular-nums mt-0.5">
                    {formattedPrice}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#5A5248]">{texts.priceOnRequestDetail}</p>
              )}
            </div>

            {stockCount !== null && (
              <span
                className={`text-xs font-semibold tabular-nums ${
                  outOfStock ? 'text-red-700' : 'text-emerald-800'
                }`}
              >
                {outOfStock ? 'Esgotado' : `${stockCount} disponível(is)`}
              </span>
            )}
          </div>

          {(product.fullDescription || product.shortDescription) && (
            <div className="space-y-3 text-sm sm:text-base text-[#4A433A] leading-relaxed whitespace-pre-line">
              {product.fullDescription || product.shortDescription}
            </div>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                setOrderError('');
                setCreatedOrder(null);
                setOrderOpen(true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-base bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-50 disabled:cursor-not-allowed text-[#1F1C18] transition-colors"
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              <span>{outOfStock ? 'Indisponível no momento' : 'Fazer pedido agora'}</span>
            </button>

            {action.configured ? (
              <a
                href={action.href}
                target={action.external ? '_blank' : undefined}
                rel={action.external ? 'noopener noreferrer' : undefined}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-[#0284C7] hover:bg-[#0369A1] text-white transition-colors"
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
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-[#0284C7] hover:bg-[#0369A1] text-white transition-colors"
              >
                {product.buttonType === 'whatsapp' ? (
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{product.buttonText || 'Comprar'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] hover:bg-[#F7F3EC] text-sm font-medium text-[#1F1C18] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                  <span>Link copiado!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  <span>{texts.shareProductButtonText}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="pt-8 border-t border-[#E8DFD1]">
          <h2 id="related-heading" className="font-display text-2xl font-bold text-[#1F1C18]">
            {texts.relatedProductsPrefix} {category?.name || 'destaques'}
          </h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((item) => {
              const relatedPrice = formatProductPrice(item);
              return (
                <a
                  key={item.id}
                  href={`/produto/${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/produto/${item.slug}`);
                  }}
                  className="group bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden hover:shadow-md transition-shadow"
                >
                  <div className="aspect-[4/3] bg-[#F7F3EC] overflow-hidden">
                    <SafeImage
                      src={item.imageUrl}
                      mobileSrc={item.mobileImageUrl}
                      alt={item.imageAlt || item.name}
                      fallbackTitle={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="font-display font-semibold text-[#1F1C18] group-hover:text-[#0284C7]">
                      {item.name}
                    </h3>
                    {relatedPrice && (
                      <p className="mt-1 text-sm font-bold text-[#1F1C18] tabular-nums">
                        {relatedPrice}
                      </p>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Order Modal (status: pendente, server-side pricing & atomic stock decrement) */}
      {orderOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-lg w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-start justify-between gap-3 border-b border-[#E8DFD1] pb-3">
              <div>
                <h2 id="order-modal-title" className="font-display text-xl font-bold text-[#1F1C18]">
                  Solicitar Pedido
                </h2>
                <p className="text-xs text-[#6E6559] mt-0.5">{product.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setOrderOpen(false)}
                aria-label="Fechar janela de pedido"
                className="p-1.5 rounded-lg hover:bg-[#F7F3EC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdOrder ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-emerald-900">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>Pedido registrado com sucesso!</span>
                  </div>
                  <p className="text-sm tabular-nums">
                    Código: <strong>{createdOrder.code}</strong> · Status:{' '}
                    <strong>{createdOrder.status}</strong>
                  </p>
                  <p className="text-sm tabular-nums">
                    Total confirmado pelo servidor:{' '}
                    <strong>
                      {createdOrder.totalCents > 0
                        ? formatPriceCents(createdOrder.totalCents)
                        : 'Sob consulta'}
                    </strong>
                  </p>
                </div>
                <p className="text-xs text-[#5A5248] leading-relaxed">
                  Nenhum pagamento foi cobrado agora. Nossa equipe entrará em contato pelos dados informados para alinhar detalhes e concluir o atendimento.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setOrderOpen(false)}
                    className="px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
                  >
                    Concluir
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleOrderSubmit} className="space-y-4">
                <div className="rounded-xl bg-[#FFFCF7] border border-[#E8DFD1] p-3.5 flex items-center justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-semibold text-[#1F1C18]">Quantidade</p>
                    <p className="text-xs text-[#6E6559] tabular-nums">
                      {stockCount !== null ? `${stockCount} disponível(is)` : 'Sob disponibilidade'}
                    </p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={stockCount !== null ? Math.max(1, stockCount) : 100}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    className="w-20 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm text-center tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="order-name" className="block text-sm font-medium text-[#1F1C18] mb-1">
                    Nome completo *
                  </label>
                  <input
                    id="order-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="order-email" className="block text-sm font-medium text-[#1F1C18] mb-1">
                      E-mail *
                    </label>
                    <input
                      id="order-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="order-phone" className="block text-sm font-medium text-[#1F1C18] mb-1">
                      WhatsApp / Telefone *
                    </label>
                    <input
                      id="order-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="(71) 9..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="order-notes" className="block text-sm font-medium text-[#1F1C18] mb-1">
                    Observações do projeto (opcional)
                  </label>
                  <textarea
                    id="order-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Conte rapidamente o que você precisa..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm"
                  />
                </div>

                <p className="text-[11px] text-[#6E6559]">
                  O valor final é calculado exclusivamente no servidor. O pedido ficará com status <strong>pendente</strong> (sem cobrança online neste momento).
                </p>

                {orderError && (
                  <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
                    {orderError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOrderOpen(false)}
                    className="px-4 py-2.5 rounded-lg border border-[#E8DFD1] text-sm font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#1F1C18] text-sm font-semibold"
                  >
                    {submitting ? 'Registrando...' : 'Confirmar pedido'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

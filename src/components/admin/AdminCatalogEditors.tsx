import { useState } from 'react';
import { ExternalLink, Eye, EyeOff, Link2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  Category,
  HeroBanner,
  HeroSliderSettings,
  Product,
  SecondaryBanner,
  StoreData,
} from '../../types/store';
import { SafeImage } from '../SafeImage';
import { ResponsiveImageUploadField } from './AdminHelpers';
import {
  formatPriceCents,
  formatProductPrice,
  isSafeHref,
  parsePriceInputToCents,
} from '../../utils/storeHelpers';
import { apiFetch } from '../../utils/api';
import { usePendingUploads } from '../../utils/pendingUploads';

interface BannerLinkFieldProps {
  store: StoreData;
  url: string;
  openInNewTab?: boolean;
  inputId: string;
  onChangeUrl: (nextUrl: string) => void;
  onChangeNewTab: (next: boolean) => void;
}

function BannerLinkField({
  store,
  url,
  openInNewTab,
  inputId,
  onChangeUrl,
  onChangeNewTab,
}: BannerLinkFieldProps) {
  const trimmed = url.trim();
  const isInvalid = Boolean(trimmed && !isSafeHref(trimmed));
  const isExternal = trimmed.startsWith('http://') || trimmed.startsWith('https://');

  const internalOptions: Array<{ label: string; value: string }> = [
    { label: 'Página inicial (Home)', value: '/' },
    { label: 'Blog', value: '/blog' },
    { label: 'Sobre Nós', value: '/sobre' },
    { label: 'Contatos', value: '/contatos' },
    ...store.categories
      .filter((c) => c.active)
      .map((c) => ({ label: `Categoria: ${c.name}`, value: `/categoria/${c.slug}` })),
    ...store.products
      .filter((p) => p.active)
      .map((p) => ({ label: `Serviço: ${p.name}`, value: `/produto/${p.slug}` })),
  ];

  return (
    <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF]/70 p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0369A1]">
        <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Link ao clicar na imagem (página ou anúncio)</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label htmlFor={inputId} className="block text-xs font-medium text-[#1F1C18] mb-1">
            Endereço do link (opcional)
          </label>
          <input
            id={inputId}
            type="text"
            value={url}
            onChange={(e) => {
              const next = e.target.value;
              onChangeUrl(next);
              if (next.trim().startsWith('http://') || next.trim().startsWith('https://')) {
                onChangeNewTab(true);
              }
            }}
            placeholder="/categoria/criacao-de-sites ou https://anuncio.com.br"
            className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
          />
          <p className="text-[11px] text-[#5A5248] mt-1">
            Use um caminho interno (ex.: <span className="font-medium">/categoria/criacao-de-sites</span>) ou um link completo de anúncio/WhatsApp (ex.: <span className="font-medium">https://...</span>).
          </p>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${inputId}-preset`} className="block text-xs font-medium text-[#1F1C18] mb-1">
            Atalho rápido para uma página da loja
          </label>
          <select
            id={`${inputId}-preset`}
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              onChangeUrl(e.target.value);
              onChangeNewTab(false);
            }}
            className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
          >
            <option value="">Selecionar página, categoria ou serviço...</option>
            {internalOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-[#1F1C18] cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(openInNewTab || isExternal)}
          disabled={isExternal}
          onChange={(e) => onChangeNewTab(e.target.checked)}
        />
        <span>
          Abrir em nova aba {isExternal ? '(ativado automaticamente para links externos)' : '(opcional para páginas internas)'}
        </span>
      </label>

      {isInvalid && (
        <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          Link inválido. Use um endereço que comece com <span className="font-semibold">/</span>, <span className="font-semibold">https://</span> ou <span className="font-semibold">http://</span>.
        </p>
      )}
    </div>
  );
}

/* ==================== PRODUTOS ==================== */

interface ProductsEditorProps {
  store: StoreData;
  token: string;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
  onStoreSnapshotUpdated?: (next: StoreData, message?: string) => void;
  onReportFailedBlobs?: (items: Array<{ url: string; error: string }>) => void;
  onAskConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function ProductsEditor({
  store,
  token,
  saving,
  onSaveStore,
  onStoreSnapshotUpdated,
  onReportFailedBlobs,
  onAskConfirm,
}: ProductsEditorProps) {
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [previewing, setPreviewing] = useState<Product | null>(null);

  const [productApiError, setProductApiError] = useState('');
  const [listError, setListError] = useState('');
  const [productApiBusy, setProductApiBusy] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState('');
  const { flushPendingUploads, commitPendingUrls, rollbackUploadedUrls } = usePendingUploads();

  const filtered = [...store.products]
    .filter((p) => (filterCat === 'all' ? true : p.categoryId === filterCat))
    .filter((p) =>
      search.trim()
        ? p.name.toLowerCase().includes(search.trim().toLowerCase())
        : true,
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const startNewProduct = () => {
    const defaultCat = store.categories[0]?.id || 'cat-criacao';
    setProductApiError('');
    setEditing({
      id: `prod-${Date.now()}`,
      name: '',
      slug: '',
      categoryId: defaultCat,
      imageUrl: '',
      imageAlt: '',
      shortDescription: '',
      fullDescription: '',
      price: '',
      priceCents: 0,
      stock: 10,
      buttonText: 'Solicitar orçamento',
      buttonType: 'whatsapp',
      destinationUrl: '',
      whatsappMessage: store.settings.defaultWhatsappTemplate || 'Olá! Tenho interesse no serviço: {produto}',
      active: true,
      displayOrder: store.products.length + 1,
      seoTitle: '',
      seoDescription: '',
      isDemo: false,
    });
  };

  const handleSaveProduct = async () => {
    if (!editing || !editing.name.trim()) return;
    setProductApiError('');
    setListError('');
    setProductApiBusy(true);

    const priceCents =
      typeof editing.priceCents === 'number' && Number.isFinite(editing.priceCents) && editing.priceCents >= 0
        ? Math.round(editing.priceCents)
        : parsePriceInputToCents(editing.price);
    const stock =
      typeof editing.stock === 'number' && Number.isFinite(editing.stock) && editing.stock >= 0
        ? Math.round(editing.stock)
        : 0;

    const rawPayload: Product = {
      ...editing,
      priceCents,
      stock,
      price: editing.price.trim() || (priceCents > 0 ? (priceCents / 100).toFixed(2).replace('.', ',') : ''),
    };

    const exists = store.products.some((p) => p.id === rawPayload.id);
    let uploadedUrls: string[] = [];
    let usedPreviewUrls: string[] = [];

    try {
      // 1. Upload queued images ONLY when clicking Save
      const flushed = await flushPendingUploads(rawPayload);
      uploadedUrls = flushed.uploadedUrls;
      usedPreviewUrls = flushed.usedPreviewUrls;
      const payload = flushed.resolved;

      // 2. Persist in Redis via /api/products (backend deletes replaced old Blob URLs AFTER save succeeds)
      const res = await apiFetch(
        exists ? `/api/products/${encodeURIComponent(payload.id)}` : '/api/products',
        {
          method: exists ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        product?: Product;
        failedBlobUrls?: Array<{ url: string; error: string }>;
        error?: string;
      };

      if (!res.ok || !data.product) {
        // Roll back newly uploaded Blob images while keeping local File refs for retry
        const rollbackFailed = await rollbackUploadedUrls(uploadedUrls);
        const rollbackNote =
          rollbackFailed.length > 0
            ? ` Atenção: não foi possível desfazer ${rollbackFailed.length} upload(s) recém-enviado(s).`
            : '';
        setProductApiError((data.error || 'Não foi possível salvar o produto.') + rollbackNote);
        return;
      }

      commitPendingUrls(usedPreviewUrls);

      if (data.failedBlobUrls && data.failedBlobUrls.length > 0) {
        onReportFailedBlobs?.(data.failedBlobUrls);
      }

      const savedProd = data.product;
      const updatedProducts = exists
        ? store.products.map((p) => (p.id === savedProd.id ? savedProd : p))
        : [...store.products, savedProd];
      const nextStore: StoreData = { ...store, products: updatedProducts };

      if (onStoreSnapshotUpdated) {
        onStoreSnapshotUpdated(
          nextStore,
          exists ? 'Produto atualizado e salvo com sucesso.' : 'Novo produto cadastrado com sucesso.',
        );
      } else {
        await onSaveStore(
          nextStore,
          exists ? 'Produto atualizado e salvo com sucesso.' : 'Novo produto cadastrado com sucesso.',
        );
      }
      setEditing(null);
    } catch (err) {
      if (uploadedUrls.length > 0) {
        await rollbackUploadedUrls(uploadedUrls);
      }
      setProductApiError(
        err instanceof Error
          ? err.message
          : 'Erro de comunicação com o servidor ao salvar o produto. Tente novamente.',
      );
    } finally {
      setProductApiBusy(false);
    }
  };

  const toggleActive = async (prod: Product) => {
    setListError('');
    const nextActive = !prod.active;
    try {
      const res = await apiFetch(`/api/products/${encodeURIComponent(prod.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      });
      const data = (await res.json().catch(() => ({}))) as { product?: Product; error?: string };
      if (!res.ok) {
        setListError(data.error || 'Não foi possível alterar a visibilidade do produto.');
        return;
      }
      const updatedProducts = store.products.map((p) =>
        p.id === prod.id ? (data.product || { ...p, active: nextActive }) : p,
      );
      const nextStore = { ...store, products: updatedProducts };
      const msg = nextActive ? 'Produto exibido na loja com sucesso.' : 'Produto ocultado da loja com sucesso.';
      if (onStoreSnapshotUpdated) {
        onStoreSnapshotUpdated(nextStore, msg);
      } else {
        await onSaveStore(nextStore, msg);
      }
    } catch {
      setListError('Falha de rede ao alterar visibilidade do produto.');
    }
  };

  const requestDelete = (prod: Product) => {
    onAskConfirm(
      'Excluir produto',
      `Deseja realmente excluir "${prod.name}"? O registro será removido do banco de dados e todas as imagens vinculadas no Vercel Blob também serão apagadas.`,
      () => {
        void (async () => {
          setListError('');
          setDeletingProductId(prod.id);
          try {
            const res = await apiFetch(`/api/products/${encodeURIComponent(prod.id)}`, {
              method: 'DELETE',
            });
            const data = (await res.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
              failedBlobUrls?: Array<{ url: string; error: string }>;
            };
            if (!res.ok) {
              if (data.failedBlobUrls && data.failedBlobUrls.length > 0) {
                onReportFailedBlobs?.(data.failedBlobUrls);
              }
              setListError(
                data.error ||
                  'Não foi possível excluir o produto. As referências foram mantidas para que você possa tentar novamente.',
              );
              return;
            }
            const nextStore: StoreData = {
              ...store,
              products: store.products.filter((p) => p.id !== prod.id),
            };
            if (onStoreSnapshotUpdated) {
              onStoreSnapshotUpdated(nextStore, 'Produto e imagens excluídos permanentemente.');
            } else {
              await onSaveStore(nextStore, 'Produto excluído com sucesso.');
            }
          } catch {
            setListError(
              'Falha de conexão ao excluir o produto. O item foi mantido para que você possa tentar novamente.',
            );
          } finally {
            setDeletingProductId('');
          }
        })();
      },
    );
  };

  const getCategoryName = (catId: string) =>
    store.categories.find((c) => c.id === catId)?.name || 'Sem categoria';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Produtos</h2>
          <p className="text-sm text-[#5A5248]">
            Cadastre quantos produtos desejar. Na Home aparecem os 3 primeiros ativos de cada categoria.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewProduct}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Adicionar produto</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6E6559] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar produtos por nome..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
          />
        </div>
        <select
          aria-label="Filtrar por categoria"
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
        >
          <option value="all">Todas as categorias ({store.products.length})</option>
          {store.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {listError && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-900">
          {listError}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-white p-10 text-center text-sm text-[#5A5248]">
          Nenhum produto encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((prod) => (
            <div
              key={prod.id}
              className={`bg-white rounded-xl border border-[#E8DFD1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                prod.active ? '' : 'opacity-70'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-20 h-15 rounded-lg overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC] shrink-0 aspect-[4/3]">
                  <SafeImage
                    src={prod.imageUrl}
                    alt={prod.imageAlt || prod.name}
                    fallbackTitle={prod.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#1F1C18] truncate">{prod.name}</p>
                  <p className="text-xs text-[#6E6559] mt-0.5 tabular-nums">
                    {getCategoryName(prod.categoryId)} · Ordem {prod.displayOrder}
                    {formatProductPrice(prod) ? ` · ${formatProductPrice(prod)}` : ' · Sem preço'}
                    {` · Estoque: ${prod.stock ?? 0}`}
                    {prod.isDemo ? ' · Demonstração' : ''}
                    {!prod.destinationUrl && !store.contact.whatsappNumber ? ' · Link pendente' : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleActive(prod)}
                  disabled={saving}
                  aria-label={prod.active ? `Ocultar ${prod.name}` : `Mostrar ${prod.name}`}
                  aria-pressed={!prod.active}
                  title={prod.active ? 'Ocultar produto da loja' : 'Mostrar produto na loja'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    prod.active
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-[#F7F3EC] border-[#E8DFD1] text-[#6E6559] hover:bg-[#E8DFD1]/60'
                  }`}
                >
                  {prod.active ? (
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{prod.active ? 'Visível' : 'Oculto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewing(prod)}
                  aria-label={`Pré-visualizar ${prod.name}`}
                  title="Pré-visualizar produto"
                  className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#F7F3EC] text-[#4A433A]"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...prod })}
                  aria-label={`Editar ${prod.name}`}
                  title="Editar produto"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold text-[#1F1C18]"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  disabled={deletingProductId === prod.id}
                  onClick={() => requestDelete(prod)}
                  aria-label={`Excluir ${prod.name}`}
                  title="Excluir produto"
                  className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Edição / Cadastro de Produto */}
      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-2xl w-full p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1F1C18]">
                {store.products.some((p) => p.id === editing.id) ? 'Editar Produto' : 'Novo Produto'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Fechar" className="p-1.5 rounded-lg hover:bg-[#F7F3EC]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <ResponsiveImageUploadField
                label="Imagem do serviço"
                desktopValue={editing.imageUrl}
                mobileValue={editing.mobileImageUrl}
                altText={editing.imageAlt}
                token={token}
                desktopRecommendedSize="800 × 600 px ou 1200 × 900 px (proporção 4:3 nos cartões e na página de detalhes)."
                mobileRecommendedSize="800 × 600 px (proporção 4:3 leve para celular)."
                desktopAspectClass="aspect-[4/3]"
                mobileAspectClass="aspect-[4/3]"
                onChangeDesktop={(url) => setEditing({ ...editing, imageUrl: url, isDemo: false })}
                onChangeMobile={(url) => setEditing({ ...editing, mobileImageUrl: url, isDemo: false })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1F1C18] mb-1">Nome do produto *</label>
                  <input
                    type="text"
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1F1C18] mb-1">Categoria *</label>
                  <select
                    value={editing.categoryId}
                    onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm bg-white"
                  >
                    {store.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1F1C18] mb-1">Texto alternativo da imagem (alt)</label>
                  <input
                    type="text"
                    value={editing.imageAlt}
                    onChange={(e) => setEditing({ ...editing, imageAlt: e.target.value })}
                    placeholder="Descreva a foto"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1F1C18] mb-1">Preço em R$ (salvo em centavos)</label>
                  <input
                    type="text"
                    value={editing.price}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setEditing({
                        ...editing,
                        price: raw,
                        priceCents: parsePriceInputToCents(raw),
                      });
                    }}
                    placeholder="Ex.: 499,90"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-[#6E6559] mt-1 tabular-nums">
                    {editing.priceCents && editing.priceCents > 0
                      ? `${formatPriceCents(editing.priceCents)} (${editing.priceCents} centavos)`
                      : '0 centavos (sob consulta)'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1F1C18] mb-1">Estoque / vagas</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={editing.stock ?? 0}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        stock: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-[#6E6559] mt-1">
                    Baixa automática ao criar pedido.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1F1C18] mb-1">Descrição curta (exibida no card)</label>
                <textarea
                  rows={2}
                  value={editing.shortDescription}
                  onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1F1C18] mb-1">Descrição completa (página do produto)</label>
                <textarea
                  rows={4}
                  value={editing.fullDescription}
                  onChange={(e) => setEditing({ ...editing, fullDescription: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F7F3EC] space-y-3">
                <p className="text-xs font-bold text-[#1F1C18]">Botão de ação e link de destino</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1F1C18] mb-1">Texto do botão</label>
                    <input
                      type="text"
                      value={editing.buttonText}
                      onChange={(e) => setEditing({ ...editing, buttonText: e.target.value })}
                      placeholder="Ex.: Contratar ou Solicitar orçamento"
                      className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F1C18] mb-1">Tipo de destino</label>
                    <select
                      value={editing.buttonType}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          buttonType: e.target.value === 'checkout' ? 'checkout' : 'whatsapp',
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                    >
                      <option value="whatsapp">Conversa no WhatsApp</option>
                      <option value="checkout">Link de checkout externo</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F1C18] mb-1">
                    {editing.buttonType === 'checkout'
                      ? 'URL do checkout externo (https://...)'
                      : 'Número do WhatsApp (com DDD) ou link wa.me (opcional se já configurado em Contatos)'}
                  </label>
                  <input
                    type="text"
                    value={editing.destinationUrl}
                    onChange={(e) => setEditing({ ...editing, destinationUrl: e.target.value })}
                    placeholder={
                      editing.buttonType === 'checkout'
                        ? 'https://pagamento.exemplo.com/produto'
                        : 'Ex.: 71999999999 ou https://wa.me/5571...'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                  />
                </div>

                {editing.buttonType === 'whatsapp' && (
                  <div>
                    <label className="block text-xs font-medium text-[#1F1C18] mb-1">
                      Mensagem inicial do WhatsApp (use {'{produto}'} para incluir o nome automaticamente)
                    </label>
                    <input
                      type="text"
                      value={editing.whatsappMessage}
                      onChange={(e) => setEditing({ ...editing, whatsappMessage: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1C18] mb-1">Ordem de exibição</label>
                  <input
                    type="number"
                    min={1}
                    value={editing.displayOrder}
                    onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-[#1F1C18] pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.active}
                    onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                    className="rounded"
                  />
                  <span>Produto ativo na loja</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-[#1F1C18] pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!editing.isDemo}
                    onChange={(e) => setEditing({ ...editing, isDemo: !e.target.checked })}
                    className="rounded"
                  />
                  <span>Conteúdo real confirmado</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E8DFD1]">
                <div>
                  <label className="block text-xs font-medium text-[#1F1C18] mb-1">Título SEO (opcional)</label>
                  <input
                    type="text"
                    value={editing.seoTitle}
                    onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1C18] mb-1">Descrição SEO (opcional)</label>
                  <input
                    type="text"
                    value={editing.seoDescription}
                    onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
              </div>
            </div>

            {productApiError && (
              <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {productApiError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8DFD1]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving || productApiBusy || !editing.name.trim()}
                onClick={() => void handleSaveProduct()}
                className="px-5 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold"
              >
                {saving || productApiBusy ? 'Salvando...' : 'Salvar produto'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pré-visualização do Produto */}
      {previewing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#E8DFD1] bg-[#F7F3EC]">
              <span className="text-xs font-bold text-[#1F1C18]">Pré-visualização do card</span>
              <button type="button" onClick={() => setPreviewing(null)} className="p-1 rounded hover:bg-black/5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-[4/3] bg-[#F7F3EC]">
              <SafeImage src={previewing.imageUrl} alt={previewing.imageAlt || previewing.name} className="w-full h-full object-cover" />
            </div>
            <div className="p-5 space-y-2">
              <p className="text-xs font-medium text-[#0284C7]">{getCategoryName(previewing.categoryId)}</p>
              <h4 className="font-display text-lg font-bold text-[#1F1C18]">{previewing.name}</h4>
              <p className="text-sm text-[#5A5248]">{previewing.shortDescription}</p>
              <div className="pt-3 flex items-center justify-between">
                <span className="font-bold text-sm text-[#1F1C18]">
                  {formatProductPrice(previewing) || 'Sob consulta'}
                </span>
                <span className="px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold">
                  {previewing.buttonText || 'Comprar'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== CATEGORIAS ==================== */

interface CategoriesEditorProps {
  store: StoreData;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
  onDeleteCategory: (
    categoryId: string,
    mode: 'move' | 'delete',
    targetCategoryId?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onAskConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function CategoriesEditor({
  store,
  saving,
  onSaveStore,
  onDeleteCategory,
  onAskConfirm,
}: CategoriesEditorProps) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [deletingCat, setDeletingCat] = useState<{ cat: Category; count: number } | null>(null);
  const [deleteMode, setDeleteMode] = useState<'move' | 'delete'>('move');
  const [targetCategoryId, setTargetCategoryId] = useState<string>('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const sorted = [...store.categories].sort((a, b) => a.displayOrder - b.displayOrder);

  const startNew = () => {
    setEditing({
      id: `cat-${Date.now()}`,
      name: '',
      slug: '',
      description: '',
      viewMoreButtonText: 'Ver mais serviços',
      displayOrder: store.categories.length + 1,
      showOnHome: true,
      active: true,
      seoTitle: '',
      seoDescription: '',
      isDemo: false,
    });
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) return;
    const exists = store.categories.some((c) => c.id === editing.id);
    const updated = exists
      ? store.categories.map((c) => (c.id === editing.id ? editing : c))
      : [...store.categories, editing];
    const ok = await onSaveStore({ ...store, categories: updated }, 'Categoria salva com sucesso.');
    if (ok) setEditing(null);
  };

  const requestDelete = (cat: Category) => {
    const count = store.products.filter((p) => p.categoryId === cat.id).length;
    if (count > 0) {
      const others = store.categories.filter((c) => c.id !== cat.id);
      setDeleteError('');
      setDeleteMode(others.length > 0 ? 'move' : 'delete');
      setTargetCategoryId(others[0]?.id || '');
      setDeletingCat({ cat, count });
      return;
    }

    onAskConfirm(
      'Excluir categoria',
      `Deseja realmente excluir a categoria "${cat.name}"?`,
      () => {
        void onDeleteCategory(cat.id, 'delete');
      },
    );
  };

  const confirmDeleteWithProducts = async () => {
    if (!deletingCat) return;
    setDeleteError('');
    if (deleteMode === 'move' && !targetCategoryId) {
      setDeleteError('Selecione uma categoria de destino para mover os produtos.');
      return;
    }
    setDeleteBusy(true);
    try {
      const result = await onDeleteCategory(
        deletingCat.cat.id,
        deleteMode,
        deleteMode === 'move' ? targetCategoryId : undefined,
      );
      if (!result.ok) {
        setDeleteError(result.error || 'Não foi possível excluir a categoria.');
        return;
      }
      setDeletingCat(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Categorias</h2>
          <p className="text-sm text-[#5A5248]">
            Gerencie Criação de Sites, Manutenção de Sites, Panfletagem Digital e crie novas categorias futuras.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-sm font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Nova categoria</span>
        </button>
      </div>

      <div className="space-y-3">
        {sorted.map((cat) => {
          const count = store.products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="bg-white rounded-xl border border-[#E8DFD1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1F1C18]">{cat.name}</p>
                {cat.description && (
                  <p className="text-xs text-[#4A433A] mt-0.5 line-clamp-2 max-w-xl">
                    {cat.description}
                  </p>
                )}
                <p className="text-xs text-[#6E6559] mt-1 tabular-nums">
                  URL: /categoria/{cat.slug} · Botão: &ldquo;{cat.viewMoreButtonText || 'Ver mais serviços'}&rdquo; · Ordem {cat.displayOrder} · {count} serviço(s) ·{' '}
                  {cat.showOnHome ? 'Exibida na Home' : 'Oculta da Home'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onSaveStore(
                      {
                        ...store,
                        categories: store.categories.map((c) =>
                          c.id === cat.id ? { ...c, active: !c.active } : c,
                        ),
                      },
                      `Categoria ${!cat.active ? 'ativada' : 'desativada'}.`,
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    cat.active
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-[#F7F3EC] border-[#E8DFD1] text-[#6E6559]'
                  }`}
                >
                  {cat.active ? 'Ativa' : 'Inativa'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...cat })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestDelete(cat)}
                  aria-label={`Excluir ${cat.name}`}
                  className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h3 className="font-display text-lg font-bold">
                {store.categories.some((c) => c.id === editing.id) ? 'Editar Categoria' : 'Nova Categoria'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded hover:bg-[#F7F3EC]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Nome da categoria *</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Slug amigável (opcional)</label>
                <input
                  type="text"
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="Gerado automaticamente se vazio"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Texto do botão "Ver mais"</label>
                  <input
                    type="text"
                    value={editing.viewMoreButtonText}
                    onChange={(e) => setEditing({ ...editing, viewMoreButtonText: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Ordem de exibição</label>
                  <input
                    type="number"
                    min={1}
                    value={editing.displayOrder}
                    onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editing.showOnHome}
                    onChange={(e) => setEditing({ ...editing, showOnHome: e.target.checked })}
                  />
                  <span>Exibir vitrine na Home</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editing.active}
                    onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  />
                  <span>Categoria ativa</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD1]">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving || !editing.name.trim()}
                onClick={() => void handleSave()}
                className="px-5 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
              >
                {saving ? 'Salvando...' : 'Salvar categoria'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingCat && (() => {
        const otherCategories = store.categories.filter((c) => c.id !== deletingCat.cat.id);
        return (
          <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-lg w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
                <h3 className="font-display text-lg font-bold text-[#1F1C18]">
                  Excluir categoria com produtos vinculados
                </h3>
                <button
                  type="button"
                  onClick={() => setDeletingCat(null)}
                  aria-label="Fechar"
                  className="p-1 rounded hover:bg-[#F7F3EC]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm text-[#4A433A]">
                A categoria <strong>&ldquo;{deletingCat.cat.name}&rdquo;</strong> possui{' '}
                <strong>{deletingCat.count} produto(s)</strong> vinculado(s). O que deseja fazer com eles?
              </p>

              <div className="space-y-3">
                <label
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    deleteMode === 'move'
                      ? 'border-[#0284C7] bg-[#F0F9FF]'
                      : 'border-[#E8DFD1] bg-[#FFFCF7]'
                  } ${otherCategories.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type="radio"
                    name="cat-delete-mode"
                    value="move"
                    disabled={otherCategories.length === 0}
                    checked={deleteMode === 'move'}
                    onChange={() => setDeleteMode('move')}
                    className="mt-1"
                  />
                  <div className="flex-1 space-y-2">
                    <p className="text-sm font-semibold text-[#1F1C18]">
                      Mover os {deletingCat.count} produto(s) para outra categoria
                    </p>
                    {otherCategories.length === 0 ? (
                      <p className="text-xs text-[#6E6559]">
                        Não há outra categoria cadastrada para receber os produtos.
                      </p>
                    ) : (
                      deleteMode === 'move' && (
                        <select
                          aria-label="Categoria de destino"
                          value={targetCategoryId}
                          onChange={(e) => setTargetCategoryId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white text-sm"
                        >
                          {otherCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      )
                    )}
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    deleteMode === 'delete'
                      ? 'border-red-500 bg-red-50'
                      : 'border-[#E8DFD1] bg-[#FFFCF7]'
                  }`}
                >
                  <input
                    type="radio"
                    name="cat-delete-mode"
                    value="delete"
                    checked={deleteMode === 'delete'}
                    onChange={() => setDeleteMode('delete')}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-red-900">
                      Excluir os {deletingCat.count} produto(s) junto com a categoria
                    </p>
                    <p className="text-xs text-red-800 mt-0.5">
                      Os produtos e todas as suas imagens no Vercel Blob serão apagados permanentemente.
                    </p>
                  </div>
                </label>
              </div>

              {deleteError && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {deleteError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD1]">
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => setDeletingCat(null)}
                  className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => void confirmDeleteWithProducts()}
                  className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {deleteBusy
                    ? 'Excluindo...'
                    : deleteMode === 'move'
                      ? 'Mover produtos e excluir categoria'
                      : 'Excluir categoria e produtos'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/* ==================== BANNERS PRINCIPAIS (ATÉ 3) ==================== */

interface HeroBannersEditorProps {
  store: StoreData;
  token: string;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
  onAskConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function HeroBannersEditor({
  store,
  token,
  saving,
  onSaveStore,
  onAskConfirm,
}: HeroBannersEditorProps) {
  const [editing, setEditing] = useState<HeroBanner | null>(null);
  const [sliderLocal, setSliderLocal] = useState<HeroSliderSettings>(store.heroSlider);

  const sortedBanners = [...store.heroBanners].sort((a, b) => a.displayOrder - b.displayOrder);

  const startNewBanner = () => {
    if (store.heroBanners.length >= 3) return;
    const nextNum = store.heroBanners.length + 1;
    setEditing({
      id: `banner-${Date.now()}`,
      slotLabel: `Banner ${nextNum}`,
      imageUrl: '',
      altText: '',
      title: '',
      description: '',
      buttonText: '',
      targetUrl: '',
      displayOrder: nextNum,
      active: true,
      isDemo: false,
    });
  };

  const handleSaveBanner = async () => {
    if (!editing) return;
    const exists = store.heroBanners.some((b) => b.id === editing.id);
    const updated = exists
      ? store.heroBanners.map((b) => (b.id === editing.id ? editing : b))
      : [...store.heroBanners, editing];
    const ok = await onSaveStore({ ...store, heroBanners: updated }, 'Banner principal salvo com sucesso.');
    if (ok) setEditing(null);
  };

  const requestDelete = (banner: HeroBanner) => {
    onAskConfirm(
      'Excluir banner principal',
      `Deseja remover "${banner.slotLabel || 'este banner'}"?`,
      () => {
        const updated = store.heroBanners.filter((b) => b.id !== banner.id);
        void onSaveStore({ ...store, heroBanners: updated }, 'Banner removido com sucesso.');
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Banners Principais</h2>
          <p className="text-sm text-[#5A5248]">
            Use apenas o <strong>Banner 1</strong> estático ou adicione até 3 banners com transição automática da direita para a esquerda.
          </p>
        </div>
        {store.heroBanners.length < 3 && (
          <button
            type="button"
            onClick={startNewBanner}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-sm font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Adicionar banner ({store.heroBanners.length}/3)</span>
          </button>
        )}
      </div>

      <div className="space-y-4">
        {sortedBanners.map((banner, idx) => (
          <div key={banner.id} className="bg-white rounded-xl border border-[#E8DFD1] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-36 aspect-[16/9] rounded-lg overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC] shrink-0">
                <SafeImage src={banner.imageUrl} alt={banner.altText || banner.slotLabel} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1F1C18]">
                  {idx === 0 ? 'Banner 1 (Principal inicial)' : banner.slotLabel || `Banner ${idx + 1}`}
                </p>
                <p className="text-xs text-[#6E6559] mt-0.5 truncate">
                  {banner.title || 'Sem título sobreposto (exibirá apenas a imagem)'} · Ordem {banner.displayOrder}
                </p>
                <p className="text-xs text-[#0284C7] mt-0.5 flex items-center gap-1 truncate">
                  {banner.targetUrl ? (
                    <>
                      {banner.openInNewTab || banner.targetUrl.startsWith('http') ? (
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <Link2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{banner.targetUrl}</span>
                    </>
                  ) : (
                    <span className="text-[#6E6559]">Sem link na imagem</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void onSaveStore(
                    {
                      ...store,
                      heroBanners: store.heroBanners.map((b) =>
                        b.id === banner.id ? { ...b, active: !b.active } : b,
                      ),
                    },
                    `Banner ${!banner.active ? 'ativado' : 'desativado'}.`,
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  banner.active
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-[#F7F3EC] border-[#E8DFD1] text-[#6E6559]'
                }`}
              >
                {banner.active ? 'Ativo' : 'Inativo'}
              </button>
              <button
                type="button"
                onClick={() => setEditing({ ...banner })}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                <span>Editar</span>
              </button>
              {store.heroBanners.length > 1 && (
                <button
                  type="button"
                  onClick={() => requestDelete(banner)}
                  aria-label={`Excluir ${banner.slotLabel}`}
                  className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Configurações do Slider */}
      <div className="bg-white rounded-xl border border-[#E8DFD1] p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-[#1F1C18]">Comportamento do Slider</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={sliderLocal.autoplay}
              onChange={(e) => setSliderLocal({ ...sliderLocal, autoplay: e.target.checked })}
            />
            <span>Rotação automática</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={sliderLocal.showArrows}
              onChange={(e) => setSliderLocal({ ...sliderLocal, showArrows: e.target.checked })}
            />
            <span>Exibir setas laterais</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={sliderLocal.showDots}
              onChange={(e) => setSliderLocal({ ...sliderLocal, showDots: e.target.checked })}
            />
            <span>Exibir indicadores</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={sliderLocal.showPauseButton}
              onChange={(e) => setSliderLocal({ ...sliderLocal, showPauseButton: e.target.checked })}
            />
            <span>Botão Pausar / Retomar</span>
          </label>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-56">
            <label className="block text-xs font-medium text-[#1F1C18] mb-1">
              Tempo entre slides (segundos)
            </label>
            <input
              type="number"
              min={2}
              max={15}
              value={Math.round(sliderLocal.intervalMs / 1000)}
              onChange={(e) =>
                setSliderLocal({
                  ...sliderLocal,
                  intervalMs: Math.min(15, Math.max(2, Number(e.target.value) || 5)) * 1000,
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void onSaveStore({ ...store, heroSlider: sliderLocal }, 'Configurações do slider salvas.')
            }
            className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
          >
            Salvar opções do slider
          </button>
        </div>
      </div>

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-2xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h3 className="font-display text-lg font-bold">{editing.slotLabel || 'Editar Banner'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded hover:bg-[#F7F3EC]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <ResponsiveImageUploadField
              label={`Imagem (${editing.slotLabel || 'Banner'})`}
              helperText="Envie a arte do banner principal da Home separada para desktop e celular."
              desktopValue={editing.imageUrl}
              mobileValue={editing.mobileImageUrl}
              altText={editing.altText}
              token={token}
              desktopRecommendedSize="1920 × 780 px (proporção 16:6,5 no desktop)."
              mobileRecommendedSize="800 × 450 px (proporção 16:9 no celular)."
              desktopAspectClass="aspect-[16/9]"
              mobileAspectClass="aspect-[16/9]"
              onChangeDesktop={(url) => setEditing({ ...editing, imageUrl: url, isDemo: false })}
              onChangeMobile={(url) => setEditing({ ...editing, mobileImageUrl: url, isDemo: false })}
            />

            <BannerLinkField
              store={store}
              inputId="hero-banner-link"
              url={editing.targetUrl}
              openInNewTab={editing.openInNewTab}
              onChangeUrl={(targetUrl) => setEditing({ ...editing, targetUrl })}
              onChangeNewTab={(openInNewTab) => setEditing({ ...editing, openInNewTab })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Identificação do slot</label>
                <input
                  type="text"
                  value={editing.slotLabel}
                  onChange={(e) => setEditing({ ...editing, slotLabel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Ordem de exibição (1 a 3)</label>
                <input
                  type="number"
                  min={1}
                  max={3}
                  value={editing.displayOrder}
                  onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Texto alternativo da imagem (alt)</label>
              <input
                type="text"
                value={editing.altText}
                onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Título opcional (deixe vazio para não exibir texto sobre a imagem)
              </label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Descrição opcional</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Texto do botão sobre o banner (opcional)</label>
              <input
                type="text"
                value={editing.buttonText}
                onChange={(e) => setEditing({ ...editing, buttonText: e.target.value })}
                placeholder="Ex.: Ver oferta ou Saiba mais (usa o mesmo link da imagem)"
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
              />
              <span>Banner ativo</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD1]">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveBanner()}
                className="px-5 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
              >
                {saving ? 'Salvando...' : 'Salvar banner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== QUATRO BANNERS SECUNDÁRIOS (4:3) ==================== */

interface SecondaryBannersEditorProps {
  store: StoreData;
  token: string;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
  onAskConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function SecondaryBannersEditor({
  store,
  token,
  saving,
  onSaveStore,
  onAskConfirm,
}: SecondaryBannersEditorProps) {
  const [editing, setEditing] = useState<SecondaryBanner | null>(null);
  const sorted = [...store.secondaryBanners].sort((a, b) => a.displayOrder - b.displayOrder);

  const startNew = () => {
    if (store.secondaryBanners.length >= 4) return;
    const nextNum = store.secondaryBanners.length + 1;
    setEditing({
      id: `sec-${Date.now()}`,
      slotLabel: `Banner secundário ${nextNum}`,
      imageUrl: '',
      altText: '',
      targetUrl: '',
      displayOrder: nextNum,
      active: true,
      isDemo: false,
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    const exists = store.secondaryBanners.some((b) => b.id === editing.id);
    const updated = exists
      ? store.secondaryBanners.map((b) => (b.id === editing.id ? editing : b))
      : [...store.secondaryBanners, editing];
    const ok = await onSaveStore(
      { ...store, secondaryBanners: updated },
      exists ? 'Banner secundário 4:3 salvo com sucesso.' : 'Novo banner secundário criado com sucesso.',
    );
    if (ok) setEditing(null);
  };

  const requestDelete = (banner: SecondaryBanner) => {
    onAskConfirm(
      'Excluir banner secundário',
      `Deseja remover "${banner.slotLabel}"? As imagens vinculadas serão apagadas do armazenamento após salvar.`,
      () => {
        const updated = store.secondaryBanners.filter((b) => b.id !== banner.id);
        void onSaveStore({ ...store, secondaryBanners: updated }, 'Banner secundário excluído com sucesso.');
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">
            Banners Secundários (Proporção 4:3)
          </h2>
          <p className="text-sm text-[#5A5248]">
            Até quatro banners exibidos lado a lado no computador e reorganizados automaticamente em telas menores.
          </p>
        </div>
        {store.secondaryBanners.length < 4 && (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-sm font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Adicionar banner ({store.secondaryBanners.length}/4)</span>
          </button>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-white p-10 text-center text-sm text-[#5A5248]">
          Nenhum banner secundário cadastrado ainda. Clique em &ldquo;Adicionar banner&rdquo; para criar um.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {sorted.map((banner) => (
            <div key={banner.id} className="bg-white rounded-xl border border-[#E8DFD1] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F7F3EC]">
                <SafeImage
                  src={banner.imageUrl}
                  alt={banner.altText || banner.slotLabel}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#1F1C18]">{banner.slotLabel}</p>
                  <p className="text-xs text-[#6E6559] truncate">
                    Ordem {banner.displayOrder} · {banner.targetUrl || 'Sem link'}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveStore(
                        {
                          ...store,
                          secondaryBanners: store.secondaryBanners.map((b) =>
                            b.id === banner.id ? { ...b, active: !b.active } : b,
                          ),
                        },
                        `Banner ${!banner.active ? 'ativado' : 'desativado'}.`,
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                      banner.active
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-[#F7F3EC] border-[#E8DFD1] text-[#6E6559]'
                    }`}
                  >
                    {banner.active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{banner.active ? 'Ativo' : 'Oculto'}</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditing({ ...banner })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(banner)}
                      aria-label={`Excluir ${banner.slotLabel}`}
                      title="Excluir banner"
                      className="p-1.5 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-2xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h3 className="font-display text-lg font-bold">{editing.slotLabel}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded hover:bg-[#F7F3EC]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <ResponsiveImageUploadField
              label="Imagem do banner secundário (proporção 4:3)"
              desktopValue={editing.imageUrl}
              mobileValue={editing.mobileImageUrl}
              altText={editing.altText}
              token={token}
              desktopRecommendedSize="800 × 600 px ou 1200 × 900 px (proporção exata 4:3)."
              mobileRecommendedSize="800 × 600 px (proporção 4:3 otimizada para celular)."
              desktopAspectClass="aspect-[4/3]"
              mobileAspectClass="aspect-[4/3]"
              onChangeDesktop={(url) => setEditing({ ...editing, imageUrl: url, isDemo: false })}
              onChangeMobile={(url) => setEditing({ ...editing, mobileImageUrl: url, isDemo: false })}
            />

            <BannerLinkField
              store={store}
              inputId="secondary-banner-link"
              url={editing.targetUrl}
              openInNewTab={editing.openInNewTab}
              onChangeUrl={(targetUrl) => setEditing({ ...editing, targetUrl })}
              onChangeNewTab={(openInNewTab) => setEditing({ ...editing, openInNewTab })}
            />

            <div>
              <label className="block text-xs font-medium mb-1">Texto alternativo (alt)</label>
              <input
                type="text"
                value={editing.altText}
                onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Ordem (1 a 4)</label>
              <input
                type="number"
                min={1}
                max={4}
                value={editing.displayOrder}
                onChange={(e) => setEditing({ ...editing, displayOrder: Number(e.target.value) || 1 })}
                className="w-full sm:w-32 px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
              />
              <span>Banner ativo</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DFD1]">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="px-5 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
              >
                {saving ? 'Salvando...' : 'Salvar banner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

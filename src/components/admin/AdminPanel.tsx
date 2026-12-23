import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  FolderTree,
  HardDrive,
  Image,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Package,
  Palette,
  PanelBottom,
  RefreshCw,
  Settings,
  ShoppingBag,
  Type,
  User,
  X,
} from 'lucide-react';
import type { AuthStatus, ContactMessage, Order, OrderStatus, StoreData } from '../../types/store';
import { apiFetch, deleteBlobAssets } from '../../utils/api';
import { PendingUploadsProvider, usePendingUploads } from '../../utils/pendingUploads';
import { ConfirmModal } from './AdminHelpers';
import {
  CategoriesEditor,
  HeroBannersEditor,
  ProductsEditor,
  SecondaryBannersEditor,
} from './AdminCatalogEditors';
import {
  ArtistEditor,
  BlogEditor,
  ContactsEditor,
  FooterEditor,
  HeaderEditor,
  SettingsEditor,
} from './AdminContentEditors';
import { AdminOrdersEditor } from './AdminOrdersEditor';
import { SiteTextsEditor } from './SiteTextsEditor';

type AdminTab =
  | 'visao-geral'
  | 'pedidos'
  | 'cabecalho'
  | 'textos'
  | 'banners-principais'
  | 'produtos'
  | 'categorias'
  | 'banners-secundarios'
  | 'blog'
  | 'artista'
  | 'contatos'
  | 'rodape'
  | 'configuracoes';

interface AdminPanelProps {
  authStatus: AuthStatus;
  onStoreUpdated: (next: StoreData) => void;
  onLogout: () => void;
  onBackToStore: () => void;
}

export function AdminPanel(props: AdminPanelProps) {
  return (
    <PendingUploadsProvider>
      <AdminPanelInner {...props} />
    </PendingUploadsProvider>
  );
}

function AdminPanelInner({
  authStatus,
  onStoreUpdated,
  onLogout,
  onBackToStore,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('visao-geral');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminStore, setAdminStore] = useState<StoreData | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [retryingBlobs, setRetryingBlobs] = useState(false);
  const [failedBlobItems, setFailedBlobItems] = useState<Array<{ url: string; error: string }>>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });
  const { flushPendingUploads, commitPendingUrls, rollbackUploadedUrls } = usePendingUploads();

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await apiFetch('/api/orders', { cache: 'no-store' });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { orders?: Order[]; error?: string };
      if (!res.ok) {
        setOrdersError(data.error || 'Erro ao carregar pedidos.');
      } else {
        setOrders(data.orders || []);
      }
    } catch {
      setOrdersError('Falha de conexão ao buscar pedidos.');
    } finally {
      setOrdersLoading(false);
    }
  }, [onLogout]);

  useEffect(() => {
    let cancelled = false;
    async function loadAdmin() {
      setLoading(true);
      try {
        const res = await apiFetch('/api/admin', { cache: 'no-store' });
        if (res.status === 401) {
          onLogout();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          store?: StoreData;
          messages?: ContactMessage[];
          orders?: Order[];
          error?: string;
        };
        if (!cancelled && res.ok && data.store) {
          setAdminStore(data.store);
          setMessages(data.messages || []);
          setOrders(data.orders || []);
        } else if (!cancelled) {
          setFeedback({ type: 'err', text: data.error || 'Erro ao carregar painel.' });
        }
      } catch {
        if (!cancelled) {
          setFeedback({ type: 'err', text: 'Falha de conexão ao carregar o painel.' });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAdmin();
    return () => {
      cancelled = true;
    };
  }, [onLogout]);

  const mergeFailedBlobs = useCallback((items: Array<{ url: string; error: string }>) => {
    if (!items || items.length === 0) return;
    setFailedBlobItems((prev) => {
      const map = new Map(prev.map((i) => [i.url, i]));
      for (const item of items) map.set(item.url, item);
      return [...map.values()];
    });
  }, []);

  const handleRetryFailedBlobs = async () => {
    if (failedBlobItems.length === 0) return;
    setRetryingBlobs(true);
    try {
      const result = await deleteBlobAssets(failedBlobItems.map((i) => i.url));
      setFailedBlobItems(result.failed);
      if (result.failed.length === 0) {
        showToast('ok', `${result.deleted.length} imagem(ns) antiga(s) removida(s) do Vercel Blob.`);
      } else {
        showToast('err', `Ainda não foi possível remover ${result.failed.length} imagem(ns). Tente novamente.`);
      }
    } finally {
      setRetryingBlobs(false);
    }
  };

  const handleStoreSnapshotUpdated = useCallback(
    (nextStore: StoreData, successMsg?: string) => {
      setAdminStore(nextStore);
      onStoreUpdated(nextStore);
      if (successMsg) showToast('ok', successMsg);
    },
    [onStoreUpdated, showToast],
  );

  const handleSaveStore = async (nextStore: StoreData, successMsg?: string): Promise<boolean> => {
    setSaving(true);
    let uploadedUrls: string[] = [];
    let usedPreviewUrls: string[] = [];
    try {
      // 1. Upload queued images strictly on Save (rolls back automatically if mid-batch upload fails)
      const flushed = await flushPendingUploads(nextStore);
      uploadedUrls = flushed.uploadedUrls;
      usedPreviewUrls = flushed.usedPreviewUrls;

      // 2. Save permanently to Upstash Redis (no TTL)
      const res = await apiFetch('/api/admin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(flushed.resolved),
      });
      if (res.status === 401) {
        await rollbackUploadedUrls(uploadedUrls);
        onLogout();
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        store?: StoreData;
        failedBlobUrls?: Array<{ url: string; error: string }>;
        error?: string;
      };
      if (!res.ok || !data.store) {
        const failedRollback = await rollbackUploadedUrls(uploadedUrls);
        const rollbackNote =
          failedRollback.length > 0
            ? ` Atenção: ${failedRollback.length} arquivo(s) recém-enviado(s) não puderam ser desfeitos.`
            : '';
        showToast('err', (data.error || 'Não foi possível salvar as alterações no servidor.') + rollbackNote);
        return false;
      }

      commitPendingUrls(usedPreviewUrls);
      if (data.failedBlobUrls && data.failedBlobUrls.length > 0) {
        mergeFailedBlobs(data.failedBlobUrls);
      }

      setAdminStore(data.store);
      onStoreUpdated(data.store);
      showToast('ok', successMsg || 'Alterações salvas com sucesso.');
      return true;
    } catch (err) {
      if (uploadedUrls.length > 0) {
        await rollbackUploadedUrls(uploadedUrls);
      }
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : 'Erro de comunicação com o servidor ao salvar.',
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (
    categoryId: string,
    mode: 'move' | 'delete',
    targetCategoryId?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    setSaving(true);
    try {
      const params = new URLSearchParams({
        resource: 'category',
        id: categoryId,
        mode,
      });
      if (mode === 'move' && targetCategoryId) {
        params.set('targetCategoryId', targetCategoryId);
      }
      const res = await apiFetch(`/api/admin?${params.toString()}`, {
        method: 'DELETE',
      });
      if (res.status === 401) {
        onLogout();
        return { ok: false, error: 'Sessão expirada.' };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        store?: StoreData;
        movedCount?: number;
        deletedProductsCount?: number;
        failedBlobUrls?: Array<{ url: string; error: string }>;
        error?: string;
      };
      if (!res.ok || !data.store) {
        const msg = data.error || 'Não foi possível excluir a categoria.';
        showToast('err', msg);
        return { ok: false, error: msg };
      }
      if (data.failedBlobUrls && data.failedBlobUrls.length > 0) {
        mergeFailedBlobs(data.failedBlobUrls);
      }
      setAdminStore(data.store);
      onStoreUpdated(data.store);

      const summary =
        mode === 'move' && (data.movedCount ?? 0) > 0
          ? `Categoria excluída e ${data.movedCount} produto(s) movido(s) com sucesso.`
          : mode === 'delete' && (data.deletedProductsCount ?? 0) > 0
            ? `Categoria e ${data.deletedProductsCount} produto(s) excluídos permanentemente.`
            : 'Categoria excluída com sucesso.';
      showToast('ok', summary);
      return { ok: true };
    } catch {
      const msg = 'Falha de rede ao excluir a categoria. Tente novamente.';
      showToast('err', msg);
      return { ok: false, error: msg };
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status }),
      });
      if (res.status === 401) {
        onLogout();
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        showToast('err', data.error || 'Não foi possível atualizar o status do pedido.');
        return false;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
      showToast('ok', `Status do pedido atualizado para "${status}".`);
      return true;
    } catch {
      showToast('err', 'Erro de comunicação ao atualizar o pedido.');
      return false;
    }
  };

  const handleDeleteOrder = async (orderId: string): Promise<boolean> => {
    try {
      const res = await apiFetch(`/api/orders?id=${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      if (res.status === 401) {
        onLogout();
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        showToast('err', data.error || 'Não foi possível excluir o pedido.');
        return false;
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      showToast('ok', 'Pedido excluído permanentemente.');
      return true;
    } catch {
      showToast('err', 'Erro de comunicação ao excluir o pedido.');
      return false;
    }
  };

  const askConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmState({ open: true, title, message, onConfirm });
  };

  const handleToggleReadMessage = async (id: string, read: boolean) => {
    try {
      const res = await apiFetch(`/api/admin?resource=messages&id=${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read }),
      });
      if (res.ok) {
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read } : m)));
      }
    } catch {
      showToast('err', 'Não foi possível atualizar a mensagem.');
    }
  };

  const handleDeleteMessage = (id: string) => {
    askConfirm('Excluir mensagem', 'Deseja excluir esta mensagem de contato?', () => {
      void (async () => {
        try {
          const res = await apiFetch(`/api/admin?resource=messages&id=${encodeURIComponent(id)}`, {
            method: 'DELETE',
          });
          if (res.ok) {
            setMessages((prev) => prev.filter((m) => m.id !== id));
            showToast('ok', 'Mensagem excluída.');
          }
        } catch {
          showToast('err', 'Erro ao excluir mensagem.');
        }
      })();
    });
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'visao-geral', label: 'Visão geral', icon: LayoutDashboard },
    { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
    { id: 'cabecalho', label: 'Cabeçalho e logotipo', icon: Palette },
    { id: 'textos', label: 'Textos e botões', icon: Type },
    { id: 'banners-principais', label: 'Banners principais', icon: Image },
    { id: 'produtos', label: 'Serviços', icon: Package },
    { id: 'categorias', label: 'Categorias', icon: FolderTree },
    { id: 'banners-secundarios', label: 'Banners secundários', icon: LayoutGrid },
    { id: 'blog', label: 'Blog', icon: FileText },
    { id: 'artista', label: 'Sobre Nós', icon: User },
    { id: 'contatos', label: 'Contatos', icon: Mail },
    { id: 'rodape', label: 'Rodapé', icon: PanelBottom },
    { id: 'configuracoes', label: 'Configurações gerais', icon: Settings },
  ];

  if (loading || !adminStore) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#5A5248]">
        Carregando painel administrativo...
      </div>
    );
  }

  const pendingItems: Array<{ label: string; tab: AdminTab }> = [];
  if (!adminStore.header.logoUrl) {
    pendingItems.push({ label: 'Enviar logotipo da loja', tab: 'cabecalho' });
  }
  if (adminStore.heroBanners.some((b) => b.isDemo)) {
    pendingItems.push({ label: 'Substituir imagem demonstrativa do Banner 1', tab: 'banners-principais' });
  }
  if (adminStore.products.some((p) => p.isDemo)) {
    pendingItems.push({ label: 'Substituir serviços demonstrativos por ofertas reais', tab: 'produtos' });
  }
  if (!adminStore.contact.address || !adminStore.contact.whatsappNumber || !adminStore.contact.email) {
    pendingItems.push({ label: 'Preencher endereço, WhatsApp, telefone e e-mail reais', tab: 'contatos' });
  }
  if (adminStore.artist.isDemo) {
    pendingItems.push({ label: 'Inserir foto e apresentação real da empresa/profissional', tab: 'artista' });
  }

  const unreadMessagesCount = messages.filter((m) => !m.read).length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pendente').length;

  return (
    <div className="min-h-screen bg-[#F7F3EC] text-[#1F1C18]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E8DFD1] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Alternar menu do painel"
            className="lg:hidden p-2 rounded-lg border border-[#E8DFD1] hover:bg-[#F7F3EC]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-base sm:text-lg truncate">
              Painel Administrativo
            </h1>
            <p className="text-xs text-[#6E6559] truncate">
              Conectado como {authStatus.username || 'Administrador'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
            <span>Ver loja</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1F1C18] hover:bg-[#3A342C] text-white text-xs font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {feedback && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        </div>
      )}

      {failedBlobItems.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div
            role="alert"
            className="rounded-xl border border-[#F59E0B]/60 bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>
                  Os dados foram salvos no Redis, mas <strong>{failedBlobItems.length} arquivo(s) antigo(s)</strong> não puderam ser apagados no Vercel Blob. As referências foram mantidas para você tentar novamente.
                </span>
              </div>
              <button
                type="button"
                disabled={retryingBlobs}
                onClick={() => void handleRetryFailedBlobs()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-xs font-semibold shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retryingBlobs ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{retryingBlobs ? 'Removendo...' : 'Tentar apagar novamente'}</span>
              </button>
            </div>
            <ul className="text-xs list-disc pl-6 space-y-0.5 break-all">
              {failedBlobItems.map((item) => (
                <li key={item.url}>
                  {item.url} — {item.error}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside
          className={`lg:col-span-3 bg-white rounded-2xl border border-[#E8DFD1] p-3 space-y-1 ${
            mobileMenuOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileMenuOpen(false);
                  if (tab.id === 'pedidos') {
                    void loadOrders();
                  }
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-[#0284C7] text-white font-semibold'
                    : 'text-[#4A433A] hover:bg-[#F7F3EC]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </span>
                {tab.id === 'pedidos' && pendingOrdersCount > 0 && (
                  <span className={`text-xs tabular-nums font-bold ${active ? 'text-[#FEF3C7]' : 'text-[#D97706]'}`}>
                    {pendingOrdersCount}
                  </span>
                )}
                {tab.id === 'contatos' && unreadMessagesCount > 0 && (
                  <span className={`text-xs tabular-nums font-bold ${active ? 'text-[#FEF3C7]' : 'text-[#EA580C]'}`}>
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Panel Viewport */}
        <main className="lg:col-span-9 min-w-0">
          {activeTab === 'visao-geral' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Visão Geral da Loja</h2>
                <p className="text-sm text-[#5A5248]">
                  Resumo do catálogo, pedidos e lista objetiva de campos pendentes para publicação.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
                  <p className="text-xs text-[#6E6559]">Produtos ativos</p>
                  <p className="font-display text-2xl font-bold text-[#1F1C18] tabular-nums mt-1">
                    {adminStore.products.filter((p) => p.active).length} / {adminStore.products.length}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
                  <p className="text-xs text-[#6E6559]">Pedidos pendentes</p>
                  <p className="font-display text-2xl font-bold text-[#D97706] tabular-nums mt-1">
                    {pendingOrdersCount}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
                  <p className="text-xs text-[#6E6559]">Artigos publicados</p>
                  <p className="font-display text-2xl font-bold text-[#1F1C18] tabular-nums mt-1">
                    {adminStore.blogPosts.filter((b) => b.status === 'published').length}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#E8DFD1] p-4">
                  <p className="text-xs text-[#6E6559]">Mensagens</p>
                  <p className="font-display text-2xl font-bold text-[#0284C7] tabular-nums mt-1">
                    {messages.length}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#1F1C18]">
                  Campos que ainda precisam ser preenchidos pelo proprietário
                </h3>
                {pendingItems.length === 0 ? (
                  <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
                    Todos os campos essenciais já foram atualizados com dados reais!
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {pendingItems.map((item) => (
                      <li key={item.label} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E8DFD1] bg-[#FFFBEB]/60">
                        <span className="text-sm text-[#1F1C18]">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab(item.tab)}
                          className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-xs font-semibold shrink-0"
                        >
                          Editar agora
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-5 h-5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[#1F1C18]">
                      Armazenamento e limpeza de arquivos
                    </h3>
                  </div>
                  <p className="text-sm text-[#5A5248]">
                    Verifique arquivos sem referência no Vercel Blob (ignorando uploads das últimas 24 horas) e apague somente após confirmar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('configuracoes')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <HardDrive className="w-4 h-4" aria-hidden="true" />
                  <span>Limpar arquivos sem uso</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'pedidos' && (
            <AdminOrdersEditor
              orders={orders}
              loading={ordersLoading}
              error={ordersError}
              onRefresh={loadOrders}
              onUpdateStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'cabecalho' && (
            <HeaderEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'textos' && (
            <SiteTextsEditor
              store={adminStore}
              saving={saving}
              onSaveStore={handleSaveStore}
            />
          )}

          {activeTab === 'banners-principais' && (
            <HeroBannersEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'produtos' && (
            <ProductsEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onStoreSnapshotUpdated={handleStoreSnapshotUpdated}
              onReportFailedBlobs={mergeFailedBlobs}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'categorias' && (
            <CategoriesEditor
              store={adminStore}
              saving={saving}
              onSaveStore={handleSaveStore}
              onDeleteCategory={handleDeleteCategory}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'banners-secundarios' && (
            <SecondaryBannersEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'blog' && (
            <BlogEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
            />
          )}

          {activeTab === 'artista' && (
            <ArtistEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
            />
          )}

          {activeTab === 'contatos' && (
            <ContactsEditor
              store={adminStore}
              saving={saving}
              messages={messages}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
              onToggleReadMessage={handleToggleReadMessage}
              onDeleteMessage={handleDeleteMessage}
            />
          )}

          {activeTab === 'rodape' && (
            <FooterEditor
              store={adminStore}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onAskConfirm={askConfirm}
              onEditContacts={() => setActiveTab('contatos')}
            />
          )}

          {activeTab === 'configuracoes' && (
            <SettingsEditor
              store={adminStore}
              authStatus={authStatus}
              token=""
              saving={saving}
              onSaveStore={handleSaveStore}
              onSessionExpired={onLogout}
            />
          )}
        </main>
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={() => {
          const fn = confirmState.onConfirm;
          setConfirmState((prev) => ({ ...prev, open: false }));
          fn();
        }}
      />
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type { AuthStatus, Product, StoreData } from './types/store';
import { StoreHeader } from './components/StoreHeader';
import { StoreFooter } from './components/StoreFooter';
import { HomeView } from './components/HomeView';
import { CategoryView } from './components/CategoryView';
import { ProductDetailView } from './components/ProductDetailView';
import { BlogView } from './components/BlogView';
import { ArtistView } from './components/ArtistView';
import { ContactView } from './components/ContactView';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminPanel } from './components/admin/AdminPanel';
import { updateDocumentSeo } from './utils/storeHelpers';
import { apiFetch } from './utils/api';

export default function App() {
  const [store, setStore] = useState<StoreData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  // Admin session is stored strictly in an HttpOnly cookie (zero tokens in frontend JS)
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    authenticated: false,
    needsBootstrap: false,
    envManaged: false,
  });

  // Modal shown when a product button's destination URL / WhatsApp isn't filled yet
  const [unconfiguredProduct, setUnconfiguredProduct] = useState<Product | null>(null);

  const toPublicView = useCallback((full: StoreData): StoreData => ({
    ...full,
    heroBanners: full.heroBanners
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 3),
    categories: full.categories
      .filter((c) => c.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    products: full.products
      .filter((p) => p.active)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    secondaryBanners: full.secondaryBanners
      .filter((b) => b.active)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 4),
    blogPosts: full.blogPosts.filter((p) => p.status === 'published'),
  }), []);

  const loadPublicStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) throw new Error('Falha ao carregar dados da loja.');
      const data = (await res.json()) as StoreData;
      setStore(data);
      setLoadError('');
    } catch {
      setLoadError('Não foi possível carregar os dados da loja. Atualize a página para tentar novamente.');
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth', { cache: 'no-store' });
      if (res.ok) {
        const status = (await res.json()) as AuthStatus;
        setAuthStatus(status);
      }
    } catch {
      // Ignore transient auth check error
    }
  }, []);

  useEffect(() => {
    void loadPublicStore();
    void refreshAuthStatus();
  }, [loadPublicStore, refreshAuthStatus]);

  const handleAdminLogout = useCallback(() => {
    void apiFetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => undefined);
    setAuthStatus((prev) => ({ ...prev, authenticated: false, username: undefined }));
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const normalized = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    const wasAdmin = window.location.pathname.startsWith('/admin');
    if (normalized !== window.location.pathname) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    if (wasAdmin && !normalized.startsWith('/admin')) {
      void loadPublicStore();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [loadPublicStore]);

  // Update dynamic SEO title, description, and OpenGraph metadata per route
  useEffect(() => {
    if (!store) return;

    if (currentPath === '/' || currentPath === '') {
      updateDocumentSeo({
        title: store.settings.globalSeoTitle || store.header.storeName,
        description: store.settings.globalSeoDescription,
        image: store.heroBanners[0]?.imageUrl,
      });
    } else if (currentPath.startsWith('/categoria/')) {
      const slug = currentPath.replace('/categoria/', '').split('/')[0];
      const cat = store.categories.find((c) => c.slug === slug);
      updateDocumentSeo({
        title: cat?.seoTitle || `${cat?.name || 'Categoria'} — ${store.header.storeName}`,
        description: cat?.seoDescription || cat?.description || store.settings.globalSeoDescription,
      });
    } else if (currentPath.startsWith('/produto/')) {
      const slug = currentPath.replace('/produto/', '').split('/')[0];
      const prod = store.products.find((p) => p.slug === slug);
      updateDocumentSeo({
        title: prod?.seoTitle || `${prod?.name || 'Produto'} — ${store.header.storeName}`,
        description: prod?.seoDescription || prod?.shortDescription || store.settings.globalSeoDescription,
        image: prod?.imageUrl,
      });
    } else if (currentPath === '/blog') {
      updateDocumentSeo({
        title: store.settings.blogSeoTitle || `Blog — ${store.header.storeName}`,
        description: store.settings.blogSeoDescription || store.settings.globalSeoDescription,
      });
    } else if (currentPath.startsWith('/blog/')) {
      const slug = currentPath.replace('/blog/', '').split('/')[0];
      const post = store.blogPosts.find((p) => p.slug === slug);
      updateDocumentSeo({
        title: post?.seoTitle || `${post?.title || 'Artigo'} — ${store.header.storeName}`,
        description: post?.seoDescription || post?.summary || store.settings.globalSeoDescription,
        image: post?.coverImageUrl,
      });
    } else if (currentPath === '/sobre') {
      updateDocumentSeo({
        title: store.artist.seoTitle || `Sobre Nós — ${store.header.storeName}`,
        description: store.artist.seoDescription || store.artist.biography,
        image: store.artist.photoUrl,
      });
    } else if (currentPath === '/contatos') {
      updateDocumentSeo({
        title: store.contact.seoTitle || `Contatos — ${store.header.storeName}`,
        description: store.contact.seoDescription || store.settings.globalSeoDescription,
      });
    } else if (currentPath.startsWith('/admin')) {
      updateDocumentSeo({
        title: `Administração — ${store.header.storeName}`,
        description: 'Painel administrativo da loja virtual.',
      });
    }
  }, [currentPath, store]);

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="font-display text-xl font-bold text-[#1F1C18]">Erro ao carregar a loja</p>
        <p className="text-sm text-[#5A5248]">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadPublicStore()}
          className="px-5 py-2.5 rounded-lg bg-[#F59E0B] text-[#1F1C18] font-semibold text-sm"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-sm text-[#5A5248]">
        Carregando loja virtual...
      </div>
    );
  }

  // Admin Route
  if (currentPath.startsWith('/admin')) {
    if (authStatus.authenticated) {
      return (
        <AdminPanel
          authStatus={authStatus}
          onStoreUpdated={(nextStore) => {
            setStore(toPublicView(nextStore));
            void loadPublicStore();
          }}
          onLogout={handleAdminLogout}
          onBackToStore={() => navigate('/')}
        />
      );
    }

    return (
      <div className="min-h-screen flex flex-col bg-[#FFFCF7]">
        <StoreHeader
          header={store.header}
          categories={store.categories}
          currentPath={currentPath}
          onNavigate={navigate}
        />
        <main className="flex-1">
          <AdminLogin
            authStatus={authStatus}
            onAuthenticated={(username) => {
              setAuthStatus((prev) => ({
                ...prev,
                authenticated: true,
                needsBootstrap: false,
                username,
              }));
            }}
            onBackToStore={() => navigate('/')}
          />
        </main>
      </div>
    );
  }

  const renderPage = () => {
    if (currentPath === '/' || currentPath === '') {
      return (
        <HomeView
          store={store}
          onNavigate={navigate}
          onUnconfiguredAction={(prod) => setUnconfiguredProduct(prod)}
        />
      );
    }
    if (currentPath.startsWith('/categoria/')) {
      const slug = currentPath.replace('/categoria/', '').split('/')[0];
      return (
        <CategoryView
          store={store}
          categorySlug={slug}
          onNavigate={navigate}
          onUnconfiguredAction={(prod) => setUnconfiguredProduct(prod)}
        />
      );
    }
    if (currentPath.startsWith('/produto/')) {
      const slug = currentPath.replace('/produto/', '').split('/')[0];
      return (
        <ProductDetailView
          store={store}
          productSlug={slug}
          onNavigate={navigate}
          onUnconfiguredAction={(prod) => setUnconfiguredProduct(prod)}
          onOrderCreated={() => void loadPublicStore()}
        />
      );
    }
    if (currentPath === '/blog') {
      return <BlogView store={store} onNavigate={navigate} />;
    }
    if (currentPath.startsWith('/blog/')) {
      const slug = currentPath.replace('/blog/', '').split('/')[0];
      return <BlogView store={store} postSlug={slug} onNavigate={navigate} />;
    }
    if (currentPath === '/sobre') {
      return <ArtistView store={store} onNavigate={navigate} />;
    }
    if (currentPath === '/contatos') {
      return <ContactView store={store} />;
    }

    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#1F1C18]">Página não encontrada</h1>
        <p className="text-sm text-[#5A5248]">O endereço acessado não corresponde a uma página da loja.</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-lg bg-[#F59E0B] text-[#1F1C18] font-semibold text-sm"
        >
          Ir para a Home
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFCF7] text-[#1F1C18]">
      <StoreHeader
        header={store.header}
        categories={store.categories}
        currentPath={currentPath}
        onNavigate={navigate}
      />

      <main className="flex-1">{renderPage()}</main>

      <StoreFooter
        footer={store.footer}
        header={store.header}
        contact={store.contact}
        siteTexts={store.siteTexts}
        onNavigate={navigate}
      />

      {/* Helpful modal when product checkout/WhatsApp link is still pending setup */}
      {unconfiguredProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unconfigured-action-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#0284C7]">
                <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <h3 id="unconfigured-action-title" className="font-display text-lg font-bold text-[#1F1C18]">
                  Canal de atendimento pendente
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUnconfiguredProduct(null)}
                aria-label="Fechar aviso"
                className="p-1 rounded-lg hover:bg-[#F7F3EC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#4A433A] leading-relaxed">
              O botão <strong>"{unconfiguredProduct.buttonText || 'Comprar'}"</strong> do produto{' '}
              <strong>{unconfiguredProduct.name}</strong> ainda não possui um link de checkout ou número de WhatsApp configurado pelo proprietário.
            </p>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUnconfiguredProduct(null);
                  navigate('/contatos');
                }}
                className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
              >
                Ir para Contatos
              </button>
              <button
                type="button"
                onClick={() => setUnconfiguredProduct(null)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm font-medium"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, KeyRound, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  ArtistProfile,
  AuthStatus,
  BlogPost,
  ContactConfig,
  ContactMessage,
  FooterConfig,
  FooterNavLink,
  FooterSectionKey,
  GeneralSettings,
  HeaderConfig,
  MenuItem,
  SocialLink,
  StoreData,
} from '../../types/store';
import { SafeImage } from '../SafeImage';
import { StoreFooter } from '../StoreFooter';
import { ResponsiveImageUploadField } from './AdminHelpers';
import { isSafeHref } from '../../utils/storeHelpers';

interface CommonEditorProps {
  store: StoreData;
  token: string;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
  onAskConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

/* ==================== CABEÇALHO E LOGOTIPO ==================== */

export function HeaderEditor({ store, token, saving, onSaveStore, onAskConfirm }: CommonEditorProps) {
  const [header, setHeader] = useState<HeaderConfig>(store.header);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);

  useEffect(() => {
    setHeader(store.header);
  }, [store.header]);

  const colorPresets = [
    { name: 'Verão Salvador (Padrão)', bg: '#FFFCF7', text: '#1F1C18', accent: '#F59E0B', secondary: '#0284C7' },
    { name: 'Brisa Azul-Céu', bg: '#F0F9FF', text: '#0F172A', accent: '#F59E0B', secondary: '#0284C7' },
    { name: 'Solar Quente', bg: '#FFFBEB', text: '#1F1C18', accent: '#EA580C', secondary: '#0369A1' },
  ];

  const handleSaveMenu = () => {
    if (!editingMenu || !editingMenu.label.trim()) return;
    const exists = header.menuItems.some((m) => m.id === editingMenu.id);
    const nextItems = exists
      ? header.menuItems.map((m) => (m.id === editingMenu.id ? editingMenu : m))
      : [...header.menuItems, editingMenu];
    setHeader({ ...header, menuItems: nextItems });
    setEditingMenu(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Cabeçalho e Logotipo</h2>
        <p className="text-sm text-[#5A5248]">
          Envie o logotipo da loja, edite o nome exibido, cores dentro da identidade solar e os itens do menu.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-5">
        <ResponsiveImageUploadField
          label="Logotipo da loja"
          helperText="Envie a imagem do logotipo (PNG com fundo transparente ou JPG/WEBP)."
          desktopValue={header.logoUrl}
          mobileValue={header.logoMobileUrl}
          altText={header.logoAlt}
          token={token}
          desktopRecommendedSize="320 × 80 px (exibida no cabeçalho com até 160 × 40 px)."
          mobileRecommendedSize="120 × 120 px (quadrado) ou 240 × 80 px (horizontal compacto)."
          desktopAspectClass="aspect-[16/9]"
          mobileAspectClass="aspect-[16/9]"
          onChangeDesktop={(url) => setHeader({ ...header, logoUrl: url })}
          onChangeMobile={(url) => setHeader({ ...header, logoMobileUrl: url })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Nome da loja</label>
            <input
              type="text"
              value={header.storeName}
              onChange={(e) => setHeader({ ...header, storeName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Texto alternativo do logotipo (alt)</label>
            <input
              type="text"
              value={header.logoAlt}
              onChange={(e) => setHeader({ ...header, logoAlt: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Faixa de aviso no topo (opcional — deixe vazio para ocultar)</label>
          <input
            type="text"
            value={header.announcementText}
            onChange={(e) => setHeader({ ...header, announcementText: e.target.value })}
            placeholder="Ex.: Criação, manutenção de sites e panfletagem digital"
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div className="space-y-3 pt-2 border-t border-[#E8DFD1]">
          <p className="text-sm font-semibold text-[#1F1C18]">Cores do cabeçalho (Identidade Verão de Salvador)</p>
          <div className="flex flex-wrap gap-2">
            {colorPresets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  setHeader({
                    ...header,
                    backgroundColor: preset.bg,
                    textColor: preset.text,
                    accentColor: preset.accent,
                    secondaryAccentColor: preset.secondary,
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-[#E8DFD1] bg-[#F7F3EC] hover:bg-[#FEF3C7] text-xs font-medium"
              >
                {preset.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs mb-1">Fundo</label>
              <input
                type="color"
                value={header.backgroundColor}
                onChange={(e) => setHeader({ ...header, backgroundColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E8DFD1] cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">Texto</label>
              <input
                type="color"
                value={header.textColor}
                onChange={(e) => setHeader({ ...header, textColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E8DFD1] cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">Amarelo Solar</label>
              <input
                type="color"
                value={header.accentColor}
                onChange={(e) => setHeader({ ...header, accentColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E8DFD1] cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs mb-1">Azul-Céu</label>
              <input
                type="color"
                value={header.secondaryAccentColor}
                onChange={(e) => setHeader({ ...header, secondaryAccentColor: e.target.value })}
                className="w-full h-9 rounded border border-[#E8DFD1] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#1F1C18]">Itens do Menu Principal</h3>
          <button
            type="button"
            onClick={() =>
              setEditingMenu({
                id: `nav-${Date.now()}`,
                label: '',
                target: '/',
                order: header.menuItems.length + 1,
                visible: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F3EC] hover:bg-[#FEF3C7] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar link</span>
          </button>
        </div>

        <div className="space-y-2">
          {[...header.menuItems]
            .sort((a, b) => a.order - b.order)
            .map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7]">
                <div>
                  <p className="text-sm font-semibold text-[#1F1C18]">{item.label}</p>
                  <p className="text-xs text-[#6E6559]">
                    Destino: {item.target} · Ordem {item.order} · {item.visible ? 'Visível' : 'Oculto'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMenu({ ...item })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD1] bg-white text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Editar</span>
                  </button>
                  {!item.isSystem && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskConfirm('Remover link do menu', `Excluir "${item.label}" do menu?`, () => {
                          setHeader({
                            ...header,
                            menuItems: header.menuItems.filter((m) => m.id !== item.id),
                          });
                        })
                      }
                      className="p-1.5 rounded-lg border border-[#E8DFD1] bg-white text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSaveStore({ ...store, header }, 'Cabeçalho e logotipo salvos com sucesso.')}
          className="px-6 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
        >
          {saving ? 'Salvando...' : 'Salvar cabeçalho'}
        </button>
      </div>

      {editingMenu && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h4 className="font-display font-bold">Editar Item do Menu</h4>
              <button type="button" onClick={() => setEditingMenu(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Texto exibido</label>
                <input
                  type="text"
                  value={editingMenu.label}
                  onChange={(e) => setEditingMenu({ ...editingMenu, label: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              {!editingMenu.isSystem && (
                <div>
                  <label className="block text-xs font-medium mb-1">Destino (/rota ou https://...)</label>
                  <input
                    type="text"
                    value={editingMenu.target}
                    onChange={(e) => setEditingMenu({ ...editingMenu, target: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Ordem</label>
                <input
                  type="number"
                  min={1}
                  value={editingMenu.order}
                  onChange={(e) => setEditingMenu({ ...editingMenu, order: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editingMenu.visible}
                  onChange={(e) => setEditingMenu({ ...editingMenu, visible: e.target.checked })}
                />
                <span>Visível no menu</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingMenu(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">Cancelar</button>
              <button type="button" onClick={handleSaveMenu} className="px-4 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold">Aplicar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== BLOG ==================== */

export function BlogEditor({ store, token, saving, onSaveStore, onAskConfirm }: CommonEditorProps) {
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [previewing, setPreviewing] = useState<BlogPost | null>(null);

  const startNew = () => {
    setEditing({
      id: `blog-${Date.now()}`,
      title: '',
      slug: '',
      coverImageUrl: '',
      coverImageAlt: '',
      homeImageUrl: '',
      homeMobileImageUrl: '',
      summary: '',
      content: '',
      publishedAt: new Date().toISOString().slice(0, 10),
      status: 'draft',
      seoTitle: '',
      seoDescription: '',
      isDemo: false,
    });
  };

  const handleSavePost = async () => {
    if (!editing || !editing.title.trim()) return;
    const exists = store.blogPosts.some((p) => p.id === editing.id);
    const updated = exists
      ? store.blogPosts.map((p) => (p.id === editing.id ? editing : p))
      : [editing, ...store.blogPosts];
    const ok = await onSaveStore({ ...store, blogPosts: updated }, 'Artigo salvo com sucesso.');
    if (ok) setEditing(null);
  };

  const togglePublish = (post: BlogPost) => {
    const nextStatus: BlogPost['status'] = post.status === 'published' ? 'draft' : 'published';
    const updated = store.blogPosts.map((p) =>
      p.id === post.id ? { ...p, status: nextStatus } : p,
    );
    void onSaveStore(
      { ...store, blogPosts: updated },
      nextStatus === 'published' ? 'Artigo publicado na loja.' : 'Artigo movido para rascunho.',
    );
  };

  const requestDelete = (post: BlogPost) => {
    onAskConfirm('Excluir artigo', `Deseja excluir permanentemente "${post.title}"?`, () => {
      const updated = store.blogPosts.filter((p) => p.id !== post.id);
      void onSaveStore({ ...store, blogPosts: updated }, 'Artigo excluído com sucesso.');
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Blog</h2>
          <p className="text-sm text-[#5A5248]">
            Crie, edite, pré-visualize, publique ou despublique artigos do blog.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] text-sm font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Novo artigo</span>
        </button>
      </div>

      <div className="space-y-3">
        {store.blogPosts.map((post) => (
          <div key={post.id} className="bg-white rounded-xl border border-[#E8DFD1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-20 aspect-[4/3] rounded-lg overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC] shrink-0">
                <SafeImage src={post.coverImageUrl} alt={post.coverImageAlt || post.title} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1F1C18] truncate">{post.title}</p>
                <p className="text-xs text-[#6E6559] mt-0.5">
                  {post.status === 'published' ? 'Publicado' : 'Rascunho'}
                  {post.publishedAt ? ` · ${post.publishedAt}` : ''}
                  {post.isDemo ? ' · Modelo demonstrativo' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => togglePublish(post)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  post.status === 'published'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-[#FFFBEB] border-[#F59E0B]/50 text-[#B45309]'
                }`}
              >
                {post.status === 'published' ? 'Publicado' : 'Rascunho'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewing(post)}
                title="Pré-visualizar"
                className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#F7F3EC]"
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditing({ ...post })}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                onClick={() => requestDelete(post)}
                aria-label={`Excluir ${post.title}`}
                className="p-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 text-red-700"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-2xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h3 className="font-display text-lg font-bold">
                {store.blogPosts.some((p) => p.id === editing.id) ? 'Editar Artigo' : 'Novo Artigo'}
              </h3>
              <button type="button" onClick={() => setEditing(null)}><X className="w-5 h-5" /></button>
            </div>

            <ResponsiveImageUploadField
              label="Imagem de capa do artigo"
              desktopValue={editing.coverImageUrl}
              mobileValue={editing.coverMobileImageUrl}
              altText={editing.coverImageAlt}
              token={token}
              desktopRecommendedSize="1200 × 675 px (proporção 16:9 no artigo e 4:3 na listagem)."
              mobileRecommendedSize="800 × 600 px (proporção 4:3 otimizada para tela de celular)."
              desktopAspectClass="aspect-[16/9]"
              mobileAspectClass="aspect-[4/3]"
              onChangeDesktop={(url) => setEditing({ ...editing, coverImageUrl: url, isDemo: false })}
              onChangeMobile={(url) => setEditing({ ...editing, coverMobileImageUrl: url, isDemo: false })}
            />

            <div className="pt-3 border-t border-[#E8DFD1]">
              <ResponsiveImageUploadField
                label="Imagem do artigo na Home (800 × 600 px · proporção 4:3)"
                helperText="Opcional: exibida apenas no card do blog na página inicial. Se ficar em branco, a Home usará automaticamente a imagem de capa acima."
                desktopValue={editing.homeImageUrl || ''}
                mobileValue={editing.homeMobileImageUrl}
                altText={editing.coverImageAlt || editing.title}
                token={token}
                desktopRecommendedSize="800 × 600 px (proporção exata 4:3 exibida na Home)."
                mobileRecommendedSize="800 × 600 px (proporção 4:3 otimizada para celular)."
                desktopAspectClass="aspect-[4/3]"
                mobileAspectClass="aspect-[4/3]"
                onChangeDesktop={(url) => setEditing({ ...editing, homeImageUrl: url, isDemo: false })}
                onChangeMobile={(url) => setEditing({ ...editing, homeMobileImageUrl: url, isDemo: false })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Texto alternativo da imagem (alt)</label>
              <input
                type="text"
                value={editing.coverImageAlt}
                onChange={(e) => setEditing({ ...editing, coverImageAlt: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Título do artigo *</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Data opcional (ex.: 2026-12-01)</label>
                <input
                  type="text"
                  value={editing.publishedAt}
                  onChange={(e) => setEditing({ ...editing, publishedAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Status de publicação</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value === 'published' ? 'published' : 'draft' })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm bg-white"
                >
                  <option value="published">Publicado</option>
                  <option value="draft">Rascunho (oculto na loja)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Resumo</label>
              <textarea
                rows={2}
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Conteúdo completo (use linha em branco entre parágrafos)</label>
              <textarea
                rows={7}
                value={editing.content}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!editing.isDemo}
                onChange={(e) => setEditing({ ...editing, isDemo: !e.target.checked })}
              />
              <span>Conteúdo real confirmado</span>
            </label>

            <div className="flex justify-between items-center pt-3 border-t border-[#E8DFD1]">
              <button
                type="button"
                onClick={() => setPreviewing(editing)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-xs font-semibold"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Pré-visualizar</span>
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">Cancelar</button>
                <button
                  type="button"
                  disabled={saving || !editing.title.trim()}
                  onClick={() => void handleSavePost()}
                  className="px-5 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
                >
                  {saving ? 'Salvando...' : 'Salvar artigo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {previewing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-2xl w-full p-6 space-y-4 my-8 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <span className="text-xs font-bold">Pré-visualização do artigo</span>
              <button type="button" onClick={() => setPreviewing(null)}><X className="w-4 h-4" /></button>
            </div>
            {previewing.coverImageUrl && (
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#F7F3EC]">
                <SafeImage src={previewing.coverImageUrl} alt={previewing.coverImageAlt} className="w-full h-full object-cover" />
              </div>
            )}
            <h3 className="font-display text-2xl font-bold text-[#1F1C18]">{previewing.title || 'Sem título'}</h3>
            <p className="text-sm text-[#5A5248]">{previewing.summary}</p>
            <div className="text-sm text-[#1F1C18] whitespace-pre-line leading-relaxed pt-2 border-t border-[#E8DFD1]">
              {previewing.content}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== SOBRE O ARTISTA ==================== */

export function ArtistEditor({ store, token, saving, onSaveStore }: Omit<CommonEditorProps, 'onAskConfirm'>) {
  const [artist, setArtist] = useState<ArtistProfile>(store.artist);

  useEffect(() => {
    setArtist(store.artist);
  }, [store.artist]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Sobre Nós</h2>
        <p className="text-sm text-[#5A5248]">
          Preencha apenas informações reais do profissional ou da empresa.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <ResponsiveImageUploadField
          label="Foto da equipe ou do estúdio"
          desktopValue={artist.photoUrl}
          mobileValue={artist.photoMobileUrl}
          altText={artist.photoAlt}
          token={token}
          desktopRecommendedSize="1000 × 750 px ou 1200 × 900 px (proporção 4:3 na página Sobre Nós e no bloco da Home)."
          mobileRecommendedSize="800 × 600 px (proporção 4:3 otimizada para celular)."
          desktopAspectClass="aspect-[4/3]"
          mobileAspectClass="aspect-[4/3]"
          onChangeDesktop={(url) => setArtist({ ...artist, photoUrl: url, isDemo: false })}
          onChangeMobile={(url) => setArtist({ ...artist, photoMobileUrl: url, isDemo: false })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Título da página</label>
            <input
              type="text"
              value={artist.title}
              onChange={(e) => setArtist({ ...artist, title: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Subtítulo / especialidade</label>
            <input
              type="text"
              value={artist.subtitle}
              onChange={(e) => setArtist({ ...artist, subtitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">Texto alternativo da foto (alt)</label>
          <input
            type="text"
            value={artist.photoAlt}
            onChange={(e) => setArtist({ ...artist, photoAlt: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Biografia</label>
          <textarea
            rows={4}
            value={artist.biography}
            onChange={(e) => setArtist({ ...artist, biography: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Nossa Trajetória</label>
          <textarea
            rows={4}
            value={artist.history}
            onChange={(e) => setArtist({ ...artist, history: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Como Trabalhamos</label>
          <textarea
            rows={4}
            value={artist.creativeProcess}
            onChange={(e) => setArtist({ ...artist, creativeProcess: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Textos adicionais</label>
          <textarea
            rows={3}
            value={artist.additionalText}
            onChange={(e) => setArtist({ ...artist, additionalText: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-5 pt-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={artist.showOnHome}
              onChange={(e) => setArtist({ ...artist, showOnHome: e.target.checked })}
            />
            <span>Exibir bloco "Sobre Nós" na Home</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!artist.isDemo}
              onChange={(e) => setArtist({ ...artist, isDemo: !e.target.checked })}
            />
            <span>Conteúdo real preenchido</span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveStore({ ...store, artist }, 'Página Sobre Nós salva com sucesso.')}
            className="px-6 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
          >
            {saving ? 'Salvando...' : 'Salvar informações'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== CONTATOS ==================== */

interface ContactsEditorProps extends Omit<CommonEditorProps, 'token'> {
  messages: ContactMessage[];
  onToggleReadMessage: (id: string, read: boolean) => Promise<void>;
  onDeleteMessage: (id: string) => void;
}

export function ContactsEditor({
  store,
  saving,
  messages,
  onSaveStore,
  onAskConfirm,
  onToggleReadMessage,
  onDeleteMessage,
}: ContactsEditorProps) {
  const [contact, setContact] = useState<ContactConfig>(store.contact);
  const [editingSocial, setEditingSocial] = useState<SocialLink | null>(null);

  useEffect(() => {
    setContact(store.contact);
  }, [store.contact]);

  const saveSocial = () => {
    if (!editingSocial || !editingSocial.url.trim()) return;
    const exists = contact.socialLinks.some((s) => s.id === editingSocial.id);
    const nextLinks = exists
      ? contact.socialLinks.map((s) => (s.id === editingSocial.id ? editingSocial : s))
      : [...contact.socialLinks, editingSocial];
    setContact({ ...contact, socialLinks: nextLinks });
    setEditingSocial(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Contatos e Redes Sociais</h2>
        <p className="text-sm text-[#5A5248]">
          Configure endereço, telefone, e-mail, WhatsApp oficial e redes sociais da loja.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Endereço (opcional)</label>
            <input
              type="text"
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
              placeholder="Ex.: Bairro / Cidade - UF"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Telefone</label>
            <input
              type="text"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              placeholder="(71) ..."
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">E-mail</label>
            <input
              type="email"
              value={contact.email}
              onChange={(e) => setContact({ ...contact, email: e.target.value })}
              placeholder="contato@suaempresa.com.br"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Número do WhatsApp (com DDD)</label>
            <input
              type="text"
              value={contact.whatsappNumber}
              onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })}
              placeholder="71999999999"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Texto do botão de WhatsApp</label>
            <input
              type="text"
              value={contact.whatsappButtonText}
              onChange={(e) => setContact({ ...contact, whatsappButtonText: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Mensagem inicial do WhatsApp</label>
            <input
              type="text"
              value={contact.whatsappMessage}
              onChange={(e) => setContact({ ...contact, whatsappMessage: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Horário de atendimento (opcional)</label>
            <input
              type="text"
              value={contact.businessHours}
              onChange={(e) => setContact({ ...contact, businessHours: e.target.value })}
              placeholder="Ex.: Segunda a sábado, 9h às 18h"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8DFD1] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">Redes Sociais</h3>
            <button
              type="button"
              onClick={() =>
                setEditingSocial({
                  id: `soc-${Date.now()}`,
                  platform: 'Instagram',
                  label: '',
                  url: '',
                  active: true,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7F3EC] hover:bg-[#FEF3C7] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar rede</span>
            </button>
          </div>

          {contact.socialLinks.length === 0 ? (
            <p className="text-xs text-[#6E6559]">Nenhuma rede social adicionada ainda.</p>
          ) : (
            <div className="space-y-2">
              {contact.socialLinks.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E8DFD1]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{s.label || s.platform}</p>
                    <p className="text-xs text-[#6E6559] truncate">{s.url}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingSocial({ ...s })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD1] text-xs font-semibold"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAskConfirm('Excluir rede social', `Remover "${s.label || s.platform}"?`, () => {
                          setContact({
                            ...contact,
                            socialLinks: contact.socialLinks.filter((item) => item.id !== s.id),
                          });
                        })
                      }
                      className="p-1.5 rounded-lg border border-[#E8DFD1] text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveStore({ ...store, contact }, 'Dados de contato salvos com sucesso.')}
            className="px-6 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
          >
            {saving ? 'Salvando...' : 'Salvar contatos'}
          </button>
        </div>
      </div>

      {/* Mensagens recebidas */}
      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-[#1F1C18]">
          Mensagens Recebidas ({messages.length})
        </h3>
        {messages.length === 0 ? (
          <p className="text-sm text-[#6E6559]">Nenhuma mensagem enviada pelo formulário de contato ainda.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className={`rounded-xl border p-4 space-y-2 ${msg.read ? 'border-[#E8DFD1] bg-[#FFFCF7]' : 'border-[#0284C7]/40 bg-[#F0F9FF]/60'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#1F1C18]">
                    {msg.name} · <span className="font-normal text-[#5A5248]">{msg.email}</span>
                    {msg.phone ? ` · ${msg.phone}` : ''}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onToggleReadMessage(msg.id, !msg.read)}
                      className="px-2.5 py-1 rounded border border-[#E8DFD1] bg-white text-xs font-medium"
                    >
                      {msg.read ? 'Marcar não lida' : 'Marcar como lida'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(msg.id)}
                      className="p-1.5 rounded border border-[#E8DFD1] bg-white text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#0284C7]">{msg.subject}</p>
                <p className="text-sm text-[#4A433A] whitespace-pre-line">{msg.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {editingSocial && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h4 className="font-display font-bold">Rede Social</h4>
              <button type="button" onClick={() => setEditingSocial(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Plataforma</label>
                <input
                  type="text"
                  value={editingSocial.platform}
                  onChange={(e) => setEditingSocial({ ...editingSocial, platform: e.target.value })}
                  placeholder="Instagram, Facebook, TikTok..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Rótulo exibido (ex.: @suaempresa)</label>
                <input
                  type="text"
                  value={editingSocial.label}
                  onChange={(e) => setEditingSocial({ ...editingSocial, label: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">URL completa (https://...)</label>
                <input
                  type="url"
                  value={editingSocial.url}
                  onChange={(e) => setEditingSocial({ ...editingSocial, url: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editingSocial.active}
                  onChange={(e) => setEditingSocial({ ...editingSocial, active: e.target.checked })}
                />
                <span>Ativa</span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingSocial(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">Cancelar</button>
              <button type="button" onClick={saveSocial} className="px-4 py-2 rounded-lg bg-[#0284C7] text-white text-sm font-semibold">Aplicar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== RODAPÉ ==================== */

interface FooterEditorProps extends CommonEditorProps {
  onEditContacts?: () => void;
}

export function FooterEditor({
  store,
  token,
  saving,
  onSaveStore,
  onAskConfirm,
  onEditContacts,
}: FooterEditorProps) {
  const [footer, setFooter] = useState<FooterConfig>(store.footer);
  const [editingLink, setEditingLink] = useState<FooterNavLink | null>(null);
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    setFooter(store.footer);
  }, [store.footer]);

  const hasUnsavedChanges = JSON.stringify(footer) !== JSON.stringify(store.footer);

  const sectionLabels: Record<FooterSectionKey, string> = {
    brand: 'Marca e logotipo',
    navigation: 'Links de navegação',
    contact: 'Dados de contato',
    social: 'Redes sociais',
  };

  const commitFooter = async (nextFooter: FooterConfig, successMsg?: string) => {
    setFooter(nextFooter);
    const ok = await onSaveStore({ ...store, footer: nextFooter }, successMsg || 'Rodapé salvo e sincronizado.');
    if (!ok) {
      setFooter(store.footer);
    }
    return ok;
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const next = [...footer.sectionOrder];
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    void commitFooter({ ...footer, sectionOrder: next }, 'Ordem das colunas do rodapé atualizada.');
  };

  const toggleFlag = (
    key:
      | 'showLogo'
      | 'showAddress'
      | 'showPhone'
      | 'showEmail'
      | 'showWhatsapp'
      | 'showNavigation'
      | 'showSocialLinks',
    checked: boolean,
  ) => {
    void commitFooter({ ...footer, [key]: checked }, 'Visibilidade do rodapé atualizada.');
  };

  const saveNavLink = async () => {
    if (!editingLink) return;
    const label = editingLink.label.trim();
    const target = editingLink.target.trim();
    if (!label) {
      setLinkError('Informe o texto exibido do link.');
      return;
    }
    if (!target || !isSafeHref(target)) {
      setLinkError('Informe um destino válido começando com /, https://, http://, mailto: ou tel:.');
      return;
    }
    setLinkError('');
    const normalized: FooterNavLink = {
      ...editingLink,
      label,
      target,
      order: Number(editingLink.order) || 1,
    };
    const exists = footer.navigationLinks.some((l) => l.id === normalized.id);
    const nextLinks = exists
      ? footer.navigationLinks.map((l) => (l.id === normalized.id ? normalized : l))
      : [...footer.navigationLinks, normalized];
    const ok = await commitFooter(
      { ...footer, navigationLinks: nextLinks },
      exists ? 'Link do rodapé atualizado e salvo.' : 'Novo link adicionado ao rodapé.',
    );
    if (ok) {
      setEditingLink(null);
    }
  };

  const toggleLinkVisible = (link: FooterNavLink) => {
    const nextLinks = footer.navigationLinks.map((l) =>
      l.id === link.id ? { ...l, visible: !l.visible } : l,
    );
    void commitFooter(
      { ...footer, navigationLinks: nextLinks },
      `Link "${link.label}" ${!link.visible ? 'exibido' : 'ocultado'} no rodapé.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Rodapé</h2>
          <p className="text-sm text-[#5A5248]">
            Controle logotipo, visibilidade de campos, ordem das colunas, links e texto de direitos autorais.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void commitFooter(footer, 'Rodapé salvo e sincronizado com a loja.')}
          className="px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold shrink-0"
        >
          {saving ? 'Salvando...' : 'Salvar rodapé'}
        </button>
      </div>

      {hasUnsavedChanges && (
        <div role="status" className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/50 px-4 py-3 text-xs sm:text-sm text-[#1F1C18] flex flex-wrap items-center justify-between gap-3">
          <span>Existem alterações de texto no rodapé ainda não salvas.</span>
          <button
            type="button"
            disabled={saving}
            onClick={() => void commitFooter(footer, 'Rodapé salvo e sincronizado com a loja.')}
            className="px-3.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-xs"
          >
            Salvar alterações agora
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-5">
        <ResponsiveImageUploadField
          label="Logotipo específico do rodapé (opcional — se vazio, exibe o logotipo do cabeçalho)"
          desktopValue={footer.logoUrl}
          mobileValue={footer.logoMobileUrl}
          altText={footer.logoAlt}
          token={token}
          desktopRecommendedSize="340 × 88 px (exibida no rodapé com até 170 × 44 px)."
          mobileRecommendedSize="132 × 132 px (quadrado) ou 260 × 80 px (horizontal compacto)."
          desktopAspectClass="aspect-[16/9]"
          mobileAspectClass="aspect-[16/9]"
          onChangeDesktop={(url) => void commitFooter({ ...footer, logoUrl: url }, url ? 'Logotipo desktop do rodapé atualizado.' : 'Logotipo desktop removido (usando o do cabeçalho).')}
          onChangeMobile={(url) => void commitFooter({ ...footer, logoMobileUrl: url }, url ? 'Logotipo celular do rodapé atualizado.' : 'Logotipo celular do rodapé removido.')}
        />

        <div>
          <label htmlFor="footer-logo-alt" className="block text-sm font-medium mb-1">
            Texto alternativo do logotipo do rodapé (alt)
          </label>
          <input
            id="footer-logo-alt"
            type="text"
            value={footer.logoAlt}
            onChange={(e) => setFooter({ ...footer, logoAlt: e.target.value })}
            className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
          />
        </div>

        <div className="space-y-2 pt-2 border-t border-[#E8DFD1]">
          <p className="text-sm font-semibold">Elementos visíveis (atualização automática ao marcar/desmarcar)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showLogo} onChange={(e) => toggleFlag('showLogo', e.target.checked)} /><span>Exibir logotipo</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showAddress} onChange={(e) => toggleFlag('showAddress', e.target.checked)} /><span>Exibir endereço</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showPhone} onChange={(e) => toggleFlag('showPhone', e.target.checked)} /><span>Exibir telefone</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showEmail} onChange={(e) => toggleFlag('showEmail', e.target.checked)} /><span>Exibir e-mail</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showWhatsapp} onChange={(e) => toggleFlag('showWhatsapp', e.target.checked)} /><span>Exibir WhatsApp</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showNavigation} onChange={(e) => toggleFlag('showNavigation', e.target.checked)} /><span>Exibir navegação</span></label>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={footer.showSocialLinks} onChange={(e) => toggleFlag('showSocialLinks', e.target.checked)} /><span>Exibir redes sociais</span></label>
          </div>
          {onEditContacts && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A5248] bg-[#F7F3EC] rounded-lg px-3.5 py-2.5">
              <span>Os valores de endereço, telefone, e-mail, WhatsApp e redes sociais exibidos no rodapé vêm da aba <strong>Contatos</strong>.</span>
              <button
                type="button"
                onClick={onEditContacts}
                className="font-semibold text-[#0284C7] hover:underline whitespace-nowrap shrink-0"
              >
                Editar em Contatos
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-[#E8DFD1]">
          <p className="text-sm font-semibold">Ordem das colunas do rodapé (salva automaticamente)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {footer.sectionOrder.map((key, idx) => (
              <div key={key} className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm">
                <span>{idx + 1}. {sectionLabels[key]}</span>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={`Mover ${sectionLabels[key]} para cima`} onClick={() => moveSection(idx, -1)} disabled={idx === 0 || saving} className="p-1 rounded hover:bg-[#F7F3EC] disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Mover ${sectionLabels[key]} para baixo`} onClick={() => moveSection(idx, 1)} disabled={idx === footer.sectionOrder.length - 1 || saving} className="p-1 rounded hover:bg-[#F7F3EC] disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E8DFD1]">
          <div>
            <label htmlFor="footer-copyright" className="block text-sm font-medium mb-1">Texto de direitos autorais</label>
            <input
              id="footer-copyright"
              type="text"
              value={footer.copyrightText}
              onChange={(e) => setFooter({ ...footer, copyrightText: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label htmlFor="footer-custom-note" className="block text-sm font-medium mb-1">Nota institucional do rodapé</label>
            <input
              id="footer-custom-note"
              type="text"
              value={footer.customNote}
              onChange={(e) => setFooter({ ...footer, customNote: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#E8DFD1]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Links de navegação do rodapé</p>
            <button
              type="button"
              onClick={() => {
                setLinkError('');
                setEditingLink({
                  id: `fnav-${Date.now()}`,
                  label: '',
                  target: '/',
                  order: footer.navigationLinks.length + 1,
                  visible: true,
                });
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7F3EC] hover:bg-[#FEF3C7] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar link</span>
            </button>
          </div>
          <div className="space-y-2">
            {[...footer.navigationLinks]
              .sort((a, b) => a.order - b.order)
              .map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E8DFD1] text-sm">
                  <div className="min-w-0">
                    <span className="font-medium">{l.label}</span>
                    <span className="text-xs text-[#6E6559] ml-2 break-all">
                      ({l.target}) · Ordem {l.order} · {l.visible ? 'Visível' : 'Oculto'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => toggleLinkVisible(l)}
                      aria-label={l.visible ? `Ocultar ${l.label}` : `Exibir ${l.label}`}
                      className={`p-1.5 rounded border border-[#E8DFD1] ${l.visible ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F7F3EC] text-[#6E6559]'}`}
                    >
                      {l.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLinkError('');
                        setEditingLink({ ...l });
                      }}
                      aria-label={`Editar ${l.label}`}
                      className="p-1.5 rounded border border-[#E8DFD1]"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        onAskConfirm('Remover link do rodapé', `Excluir "${l.label}"?`, () => {
                          void commitFooter(
                            {
                              ...footer,
                              navigationLinks: footer.navigationLinks.filter((x) => x.id !== l.id),
                            },
                            'Link removido do rodapé.',
                          );
                        })
                      }
                      aria-label={`Excluir ${l.label}`}
                      className="p-1.5 rounded border border-[#E8DFD1] text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void commitFooter(footer, 'Rodapé salvo e sincronizado com a loja.')}
            className="px-6 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold"
          >
            {saving ? 'Salvando...' : 'Salvar rodapé'}
          </button>
        </div>
      </div>

      {/* Live preview matching the real storefront footer */}
      <div className="rounded-2xl border border-[#E8DFD1] overflow-hidden bg-white">
        <div className="px-5 py-3 border-b border-[#E8DFD1] bg-[#FFFCF7] flex items-center justify-between">
          <span className="text-xs font-bold text-[#1F1C18]">Pré-visualização do rodapé na loja</span>
          <span className="text-xs text-[#6E6559]">
            {hasUnsavedChanges ? 'Exibindo rascunho não salvo' : 'Sincronizado com a loja'}
          </span>
        </div>
        <StoreFooter
          footer={footer}
          header={store.header}
          contact={store.contact}
          siteTexts={store.siteTexts}
          onNavigate={() => {}}
          previewMode
        />
      </div>

      {editingLink && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-3">
              <h4 className="font-display font-bold">Link do Rodapé</h4>
              <button type="button" onClick={() => setEditingLink(null)} aria-label="Fechar"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="fnav-label" className="block text-xs font-medium mb-1">Texto exibido *</label>
                <input
                  id="fnav-label"
                  type="text"
                  placeholder="Ex.: Sobre Nós"
                  value={editingLink.label}
                  onChange={(e) => setEditingLink({ ...editingLink, label: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label htmlFor="fnav-target" className="block text-xs font-medium mb-1">Destino (/rota ou https://...) *</label>
                <input
                  id="fnav-target"
                  type="text"
                  placeholder="/blog ou https://..."
                  value={editingLink.target}
                  onChange={(e) => setEditingLink({ ...editingLink, target: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm"
                />
              </div>
              <div>
                <label htmlFor="fnav-order" className="block text-xs font-medium mb-1">Ordem de exibição</label>
                <input
                  id="fnav-order"
                  type="number"
                  min={1}
                  value={editingLink.order}
                  onChange={(e) => setEditingLink({ ...editingLink, order: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
                />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingLink.visible}
                  onChange={(e) => setEditingLink({ ...editingLink, visible: e.target.checked })}
                />
                <span>Visível no rodapé</span>
              </label>
              {linkError && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {linkError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingLink(null)} className="px-4 py-2 rounded-lg border border-[#E8DFD1] text-sm">Cancelar</button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveNavLink()}
                className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
              >
                {saving ? 'Salvando...' : 'Salvar link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== CONFIGURAÇÕES GERAIS ==================== */

interface SettingsEditorProps {
  store: StoreData;
  authStatus: AuthStatus;
  token: string;
  saving: boolean;
  onSaveStore: (next: StoreData, successMsg?: string) => Promise<boolean>;
}

export function SettingsEditor({
  store,
  authStatus,
  token,
  saving,
  onSaveStore,
}: SettingsEditorProps) {
  const [settings, setSettings] = useState<GeneralSettings>(store.settings);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setSettings(store.settings);
  }, [store.settings]);

  const handlePasswordChange = async () => {
    setPwMessage(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setPwMessage({ type: 'err', text: data.error || 'Erro ao alterar senha.' });
      } else {
        setPwMessage({ type: 'ok', text: data.message || 'Senha atualizada!' });
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch {
      setPwMessage({ type: 'err', text: 'Erro de comunicação ao alterar senha.' });
    }
  };

  const exportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-estudio-digital-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1F1C18]">Configurações Gerais</h2>
        <p className="text-sm text-[#5A5248]">
          SEO global, padrões de WhatsApp, paginação, segurança de acesso e backup.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Título SEO principal da loja</label>
            <input
              type="text"
              value={settings.globalSeoTitle}
              onChange={(e) => setSettings({ ...settings, globalSeoTitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">WhatsApp padrão dos produtos</label>
            <input
              type="text"
              value={settings.defaultWhatsappNumber}
              onChange={(e) => setSettings({ ...settings, defaultWhatsappNumber: e.target.value })}
              placeholder="71999999999"
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Descrição SEO principal (meta description)</label>
            <textarea
              rows={2}
              value={settings.globalSeoDescription}
              onChange={(e) => setSettings({ ...settings, globalSeoDescription: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Mensagem padrão de WhatsApp ({'{produto}'})</label>
            <input
              type="text"
              value={settings.defaultWhatsappTemplate}
              onChange={(e) => setSettings({ ...settings, defaultWhatsappTemplate: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Produtos por página na categoria</label>
            <input
              type="number"
              min={3}
              max={36}
              value={settings.itemsPerCategoryPage}
              onChange={(e) =>
                setSettings({ ...settings, itemsPerCategoryPage: Number(e.target.value) || 9 })
              }
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Artigos do blog na Home</label>
            <input
              type="number"
              min={1}
              max={6}
              value={settings.homeBlogPostsCount}
              onChange={(e) =>
                setSettings({ ...settings, homeBlogPostsCount: Number(e.target.value) || 2 })
              }
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveStore({ ...store, settings }, 'Configurações gerais salvas.')}
            className="px-6 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold"
          >
            {saving ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </div>
      </div>

      {/* Segurança e Alteração de Senha */}
      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#D97706]" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold">Segurança do Painel</h3>
        </div>
        {authStatus.envManaged ? (
          <p className="text-sm text-[#4A433A]">
            O login administrativo está configurado via variáveis de ambiente no servidor (<code className="bg-[#F7F3EC] px-1.5 py-0.5 rounded">ADMIN_USERNAME</code> e <code className="bg-[#F7F3EC] px-1.5 py-0.5 rounded">ADMIN_PASSWORD</code>).
          </p>
        ) : (
          <div className="space-y-3 max-w-md">
            <p className="text-xs text-[#6E6559]">
              Usuário atual: <strong>{authStatus.username}</strong>. Altere sua senha abaixo sempre que necessário.
            </p>
            <input
              type="password"
              placeholder="Senha atual"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
            <input
              type="password"
              placeholder="Nova senha (mínimo 8 caracteres)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E8DFD1] text-sm"
            />
            {pwMessage && (
              <p className={`text-xs font-medium ${pwMessage.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
                {pwMessage.text}
              </p>
            )}
            <button
              type="button"
              onClick={() => void handlePasswordChange()}
              className="px-4 py-2 rounded-lg bg-[#1F1C18] text-white text-xs font-semibold"
            >
              Atualizar senha
            </button>
          </div>
        )}
      </div>

      {/* Backup e Arquitetura de Persistência */}
      <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-3">
        <h3 className="font-display text-lg font-bold">Persistência e Backup</h3>
        <p className="text-sm text-[#4A433A] leading-relaxed">
          Todas as edições e imagens enviadas são gravadas no servidor (banco SQLite em <code className="bg-[#F7F3EC] px-1 rounded">data/store.sqlite</code> e arquivos em <code className="bg-[#F7F3EC] px-1 rounded">data/uploads</code>). Para publicação em servidores com sistema de arquivos efêmero, monte um volume persistente em <code className="bg-[#F7F3EC] px-1 rounded">/app/applet/data</code> ou conecte armazenamento externo (ex.: Cloud SQL / PostgreSQL e Cloud Storage / S3).
        </p>
        <button
          type="button"
          onClick={exportJsonBackup}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] hover:bg-[#F7F3EC] text-sm font-semibold"
        >
          <Download className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
          <span>Baixar backup JSON da loja</span>
        </button>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import type { Category, HeaderConfig } from '../types/store';
import { SafeImage } from './SafeImage';
import { isSafeHref } from '../utils/storeHelpers';

interface StoreHeaderProps {
  header: HeaderConfig;
  categories: Category[];
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function StoreHeader({
  header,
  categories,
  currentPath,
  onNavigate,
}: StoreHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(true);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setCatOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const visibleMenu = [...header.menuItems]
    .filter((item) => item.visible)
    .sort((a, b) => a.order - b.order);

  const navItems = visibleMenu.filter((item) => item.target !== '/admin');
  const adminItem = visibleMenu.find((item) => item.target === '/admin');

  const handleLinkClick = (target: string) => {
    setCatOpen(false);
    setMobileOpen(false);
    if (target.startsWith('http://') || target.startsWith('https://')) {
      if (isSafeHref(target)) {
        window.open(target, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    onNavigate(target);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#E8DFD1] transition-colors"
      style={{ backgroundColor: header.backgroundColor || '#FFFCF7', color: header.textColor || '#1F1C18' }}
    >
      {header.announcementText && !announcementDismissed && (
        <div
          className="px-4 py-1.5 text-xs flex items-center justify-center gap-3 text-center border-b border-black/5"
          style={{ backgroundColor: '#FEF3C7', color: '#1F1C18' }}
        >
          <span className="truncate">{header.announcementText}</span>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="Fechar aviso do topo"
            className="p-1 rounded hover:bg-black/10 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand / Editable Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="flex items-center gap-3 min-w-0 shrink-0 group"
        >
          {header.logoUrl || header.logoMobileUrl ? (
            <SafeImage
              src={header.logoUrl}
              mobileSrc={header.logoMobileUrl}
              alt={header.logoAlt || header.storeName}
              className="h-10 w-auto max-w-[160px] object-contain rounded"
              fallbackTitle={header.storeName}
              loading="eager"
            />
          ) : (
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-base shrink-0 text-white"
              style={{
                background: `linear-gradient(135deg, ${header.accentColor || '#F59E0B'}, ${header.secondaryAccentColor || '#0284C7'})`,
              }}
              aria-hidden="true"
            >
              {(header.storeName || 'A').charAt(0).toUpperCase()}
            </span>
          )}
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap truncate max-w-[200px] sm:max-w-[260px] group-hover:opacity-80 transition-opacity">
            {header.storeName}
          </span>
        </a>

        {/* Zone 2: Desktop Navigation Links */}
        <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6">
          {navItems.map((item) => {
            if (item.target === 'categorias') {
              const isCatRoute = currentPath.startsWith('/categoria/');
              return (
                <div key={item.id} className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    aria-expanded={catOpen}
                    aria-haspopup="menu"
                    onClick={() => setCatOpen((prev) => !prev)}
                    className={`flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                      isCatRoute
                        ? 'border-[#F59E0B] font-semibold'
                        : 'border-transparent hover:border-[#0284C7]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-150 ${catOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {catOpen && (
                    <div
                      role="menu"
                      className="absolute left-0 mt-2 w-56 rounded-xl bg-white border border-[#E8DFD1] shadow-lg py-2 z-50 text-[#1F1C18]"
                    >
                      {categories.length === 0 ? (
                        <span className="block px-4 py-2 text-xs text-[#6E6559]">
                          Nenhuma categoria ativa
                        </span>
                      ) : (
                        categories.map((cat) => {
                          const catPath = `/categoria/${cat.slug}`;
                          return (
                            <a
                              key={cat.id}
                              role="menuitem"
                              href={catPath}
                              onClick={(e) => {
                                e.preventDefault();
                                handleLinkClick(catPath);
                              }}
                              className={`block px-4 py-2.5 text-sm transition-colors ${
                                currentPath === catPath
                                  ? 'bg-[#FFFBEB] text-[#B45309] font-semibold'
                                  : 'hover:bg-[#F7F3EC] text-[#1F1C18]'
                              }`}
                            >
                              {cat.name}
                            </a>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            }

            const isActive =
              item.target === '/' ? currentPath === '/' : currentPath.startsWith(item.target);
            return (
              <a
                key={item.id}
                href={item.target}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.target);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#F59E0B] font-semibold'
                    : 'border-transparent hover:border-[#0284C7]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Admin Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {adminItem && (
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/admin');
              }}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] shadow-sm hover:opacity-95"
              style={{ backgroundColor: header.secondaryAccentColor || '#0284C7' }}
            >
              {adminItem.label}
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E8DFD1] bg-white/80 text-[#1F1C18] hover:bg-[#F7F3EC] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileOpen && (
        <nav
          aria-label="Menu móvel"
          className="lg:hidden border-t border-[#E8DFD1] bg-[#FFFCF7] text-[#1F1C18] px-4 py-4 space-y-1 max-h-[80vh] overflow-y-auto"
        >
          {navItems.map((item) => {
            if (item.target === 'categorias') {
              return (
                <div key={item.id} className="border-b border-[#E8DFD1]/70 pb-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setMobileCatOpen((prev) => !prev)}
                    aria-expanded={mobileCatOpen}
                    className="w-full flex items-center justify-between py-2.5 px-3 rounded-lg text-left font-medium text-base hover:bg-[#F7F3EC]"
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${mobileCatOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {mobileCatOpen && (
                    <div className="pl-4 mt-1 space-y-1">
                      {categories.map((cat) => {
                        const catPath = `/categoria/${cat.slug}`;
                        return (
                          <a
                            key={cat.id}
                            href={catPath}
                            onClick={(e) => {
                              e.preventDefault();
                              handleLinkClick(catPath);
                            }}
                            className={`block py-2 px-3 rounded-lg text-sm ${
                              currentPath === catPath
                                ? 'bg-[#FFFBEB] text-[#B45309] font-semibold'
                                : 'text-[#4A433A] hover:bg-[#F7F3EC]'
                            }`}
                          >
                            {cat.name}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const isActive =
              item.target === '/' ? currentPath === '/' : currentPath.startsWith(item.target);
            return (
              <a
                key={item.id}
                href={item.target}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.target);
                }}
                className={`block py-2.5 px-3 rounded-lg text-base font-medium ${
                  isActive ? 'bg-[#FFFBEB] text-[#B45309] font-semibold' : 'hover:bg-[#F7F3EC]'
                }`}
              >
                {item.label}
              </a>
            );
          })}

          {adminItem && (
            <div className="pt-2">
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick('/admin');
                }}
                className="block w-full text-center py-3 px-4 rounded-lg text-sm font-semibold text-white"
                style={{ backgroundColor: header.secondaryAccentColor || '#0284C7' }}
              >
                {adminItem.label}
              </a>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}

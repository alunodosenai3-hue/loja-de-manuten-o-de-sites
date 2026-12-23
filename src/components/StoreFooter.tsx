import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { ContactConfig, FooterConfig, FooterSectionKey, HeaderConfig, SiteTexts } from '../types/store';
import { SafeImage } from './SafeImage';
import { buildWhatsappUrl, isSafeHref } from '../utils/storeHelpers';
import { DEFAULT_SITE_TEXTS } from '../utils/siteTexts';

interface StoreFooterProps {
  footer: FooterConfig;
  header: HeaderConfig;
  contact: ContactConfig;
  siteTexts?: SiteTexts;
  onNavigate: (path: string) => void;
  previewMode?: boolean;
}

export function StoreFooter({ footer, header, contact, siteTexts, onNavigate, previewMode = false }: StoreFooterProps) {
  const texts = { ...DEFAULT_SITE_TEXTS, ...(siteTexts || {}) };
  const hasCustomFooterLogo = Boolean(footer.logoUrl || footer.logoMobileUrl);
  const logoSrc = footer.logoUrl || (hasCustomFooterLogo ? '' : header.logoUrl);
  const logoMobileSrc = hasCustomFooterLogo
    ? footer.logoMobileUrl || ''
    : header.logoMobileUrl || '';
  const navLinks = [...footer.navigationLinks]
    .filter((l) => l.visible)
    .sort((a, b) => a.order - b.order);
  const activeSocials = contact.socialLinks.filter((s) => s.active && isSafeHref(s.url));
  const whatsappUrl = buildWhatsappUrl(contact.whatsappNumber, contact.whatsappMessage);

  const handleLink = (target: string) => {
    if (previewMode) return;
    if (target.startsWith('http://') || target.startsWith('https://')) {
      if (isSafeHref(target)) window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    onNavigate(target);
  };

  const sectionOrder: FooterSectionKey[] =
    footer.sectionOrder && footer.sectionOrder.length > 0
      ? footer.sectionOrder
      : ['brand', 'navigation', 'contact', 'social'];

  const renderSection = (key: FooterSectionKey) => {
    switch (key) {
      case 'brand':
        if (!footer.showLogo && !footer.customNote) return null;
        return (
          <div key="brand" className="space-y-3">
            {footer.showLogo && (
              <div className="flex items-center gap-3">
                {logoSrc || logoMobileSrc ? (
                  <SafeImage
                    src={logoSrc}
                    mobileSrc={logoMobileSrc}
                    alt={footer.logoAlt || header.storeName}
                    className="h-11 w-auto max-w-[170px] object-contain rounded"
                    fallbackTitle={header.storeName}
                  />
                ) : (
                  <span className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-base text-white bg-gradient-to-br from-[#F59E0B] to-[#0284C7]">
                    {(header.storeName || 'A').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="font-display font-bold text-lg text-[#1F1C18]">
                  {header.storeName}
                </span>
              </div>
            )}
            {footer.customNote && (
              <p className="text-sm text-[#5A5248] leading-relaxed max-w-xs">
                {footer.customNote}
              </p>
            )}
          </div>
        );

      case 'navigation':
        if (!footer.showNavigation || navLinks.length === 0) return null;
        return (
          <div key="navigation" className="space-y-3">
            <h4 className="font-display text-sm font-bold text-[#1F1C18]">{texts.footerNavigationTitle}</h4>
            <ul className="space-y-2 text-sm text-[#4A433A]">
              {navLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.target}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLink(link.target);
                    }}
                    className="hover:text-[#0284C7] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );

      case 'contact': {
        const hasAnyContact =
          footer.showAddress || footer.showPhone || footer.showEmail || footer.showWhatsapp;
        if (!hasAnyContact) return null;
        return (
          <div key="contact" className="space-y-3">
            <h4 className="font-display text-sm font-bold text-[#1F1C18]">{texts.footerContactTitle}</h4>
            <ul className="space-y-2.5 text-sm text-[#4A433A]">
              {footer.showAddress && (
                <li className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{contact.address || 'Endereço a configurar em Administração > Contatos'}</span>
                </li>
              )}
              {footer.showPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                  {contact.phone ? (
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                      onClick={(e) => {
                        if (previewMode) e.preventDefault();
                      }}
                      className="hover:text-[#0284C7]"
                    >
                      {contact.phone}
                    </a>
                  ) : (
                    <span>Telefone a configurar</span>
                  )}
                </li>
              )}
              {footer.showEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                  {contact.email ? (
                    <a
                      href={`mailto:${contact.email}`}
                      onClick={(e) => {
                        if (previewMode) e.preventDefault();
                      }}
                      className="hover:text-[#0284C7] break-all"
                    >
                      {contact.email}
                    </a>
                  ) : (
                    <span>E-mail a configurar</span>
                  )}
                </li>
              )}
              {footer.showWhatsapp && (
                <li className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                  {whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target={previewMode ? undefined : '_blank'}
                      rel={previewMode ? undefined : 'noopener noreferrer'}
                      onClick={(e) => {
                        if (previewMode) e.preventDefault();
                      }}
                      className="text-[#0284C7] font-medium hover:underline"
                    >
                      {contact.whatsappButtonText || 'Conversar pelo WhatsApp'}
                    </a>
                  ) : (
                    <span>WhatsApp a configurar</span>
                  )}
                </li>
              )}
            </ul>
          </div>
        );
      }

      case 'social':
        if (!footer.showSocialLinks) return null;
        return (
          <div key="social" className="space-y-3">
            <h4 className="font-display text-sm font-bold text-[#1F1C18]">{texts.footerSocialTitle}</h4>
            {activeSocials.length > 0 ? (
              <ul className="space-y-2 text-sm text-[#4A433A]">
                {activeSocials.map((s) => (
                  <li key={s.id}>
                    <a
                      href={s.url}
                      target={previewMode ? undefined : '_blank'}
                      rel={previewMode ? undefined : 'noopener noreferrer'}
                      onClick={(e) => {
                        if (previewMode) e.preventDefault();
                      }}
                      className="hover:text-[#0284C7] transition-colors"
                    >
                      {s.label || s.platform}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#6E6559]">
                Nenhuma rede social cadastrada no painel ainda.
              </p>
            )}
          </div>
        );
    }
  };

  const renderedSections = sectionOrder.map((sectionKey) => renderSection(sectionKey)).filter(Boolean);
  const gridColsClass =
    renderedSections.length === 1
      ? 'grid-cols-1'
      : renderedSections.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : renderedSections.length === 3
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <footer className={`${previewMode ? 'mt-0' : 'mt-16'} bg-[#F7F3EC] border-t border-[#E8DFD1] text-[#1F1C18]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {renderedSections.length > 0 && (
          <div className={`grid ${gridColsClass} gap-8`}>
            {renderedSections}
          </div>
        )}

        <div
          className={`${renderedSections.length > 0 ? 'mt-10 pt-6 border-t border-[#E8DFD1]' : ''} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5A5248]`}
        >
          {footer.copyrightText ? <p>{footer.copyrightText}</p> : <span />}
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/admin');
            }}
            className="text-[#0284C7] font-medium hover:underline"
          >
            {texts.footerAdminLinkText}
          </a>
        </div>
      </div>
    </footer>
  );
}

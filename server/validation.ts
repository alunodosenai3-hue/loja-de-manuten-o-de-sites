import crypto from 'node:crypto';
import type { SiteTexts, StoreData } from '../src/types/store.ts';
import { DEFAULT_SITE_TEXTS } from '../src/utils/siteTexts.ts';

export function cleanText(input: unknown, maxLength = 5000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function cleanHexColor(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeSafeUrl(input: unknown, allowRelative = true): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim().slice(0, 1000);
  if (!trimmed) return '';

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const allowedProtocols = ['http:', 'https:', 'mailto:', 'tel:'];
    if (allowedProtocols.includes(parsed.protocol)) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function slugify(input: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || `item-${crypto.randomBytes(3).toString('hex')}`;
}

export function detectImageExtensionFromBuffer(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

export function sanitizeStoreData(raw: unknown, current: StoreData): StoreData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dados da loja inválidos.');
  }
  const input = raw as Partial<StoreData>;

  const headerIn = input.header ?? current.header;
  const header: StoreData['header'] = {
    storeName: cleanText(headerIn.storeName, 120) || current.header.storeName,
    logoUrl: sanitizeSafeUrl(headerIn.logoUrl, true),
    logoMobileUrl: sanitizeSafeUrl(headerIn.logoMobileUrl, true),
    logoAlt: cleanText(headerIn.logoAlt, 180),
    backgroundColor: cleanHexColor(headerIn.backgroundColor, '#FFFCF7'),
    textColor: cleanHexColor(headerIn.textColor, '#1F1C18'),
    accentColor: cleanHexColor(headerIn.accentColor, '#F59E0B'),
    secondaryAccentColor: cleanHexColor(headerIn.secondaryAccentColor, '#0284C7'),
    announcementText: cleanText(headerIn.announcementText, 220),
    menuItems: Array.isArray(headerIn.menuItems)
      ? headerIn.menuItems.slice(0, 15).map((item, idx) => ({
          id: cleanText(item.id, 60) || `nav-${idx + 1}`,
          label: cleanText(item.label, 40) || 'Link',
          target: item.target === 'categorias' ? 'categorias' : sanitizeSafeUrl(item.target, true) || '/',
          order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : idx + 1,
          visible: Boolean(item.visible),
          isSystem: Boolean(item.isSystem),
        }))
      : current.header.menuItems,
  };

  const heroBanners: StoreData['heroBanners'] = Array.isArray(input.heroBanners)
    ? input.heroBanners.slice(0, 3).map((b, idx) => ({
        id: cleanText(b.id, 60) || `banner-${idx + 1}`,
        slotLabel: cleanText(b.slotLabel, 60) || `Banner ${idx + 1}`,
        imageUrl: sanitizeSafeUrl(b.imageUrl, true),
        mobileImageUrl: sanitizeSafeUrl(b.mobileImageUrl, true),
        altText: cleanText(b.altText, 200),
        title: cleanText(b.title, 140),
        description: cleanText(b.description, 320),
        buttonText: cleanText(b.buttonText, 50),
        targetUrl: sanitizeSafeUrl(b.targetUrl, true),
        openInNewTab: Boolean(b.openInNewTab),
        displayOrder: typeof b.displayOrder === 'number' && Number.isFinite(b.displayOrder) ? b.displayOrder : idx + 1,
        active: Boolean(b.active),
        isDemo: Boolean(b.isDemo),
      }))
    : current.heroBanners;

  const sliderIn = input.heroSlider ?? current.heroSlider;
  const heroSlider: StoreData['heroSlider'] = {
    autoplay: Boolean(sliderIn.autoplay),
    intervalMs:
      typeof sliderIn.intervalMs === 'number' && sliderIn.intervalMs >= 2000 && sliderIn.intervalMs <= 15000
        ? Math.round(sliderIn.intervalMs)
        : 5500,
    showArrows: Boolean(sliderIn.showArrows),
    showDots: Boolean(sliderIn.showDots),
    showPauseButton: Boolean(sliderIn.showPauseButton),
  };

  const categories: StoreData['categories'] = Array.isArray(input.categories)
    ? input.categories.slice(0, 50).map((c, idx) => {
        const name = cleanText(c.name, 80) || `Categoria ${idx + 1}`;
        return {
          id: cleanText(c.id, 60) || `cat-${crypto.randomBytes(4).toString('hex')}`,
          name,
          slug: slugify(cleanText(c.slug, 100) || name),
          description: cleanText(c.description, 500),
          viewMoreButtonText: cleanText(c.viewMoreButtonText, 60) || 'Ver mais produtos',
          displayOrder: typeof c.displayOrder === 'number' && Number.isFinite(c.displayOrder) ? c.displayOrder : idx + 1,
          showOnHome: Boolean(c.showOnHome),
          active: Boolean(c.active),
          seoTitle: cleanText(c.seoTitle, 120),
          seoDescription: cleanText(c.seoDescription, 220),
          isDemo: Boolean(c.isDemo),
        };
      })
    : current.categories;

  const products: StoreData['products'] = Array.isArray(input.products)
    ? input.products.slice(0, 500).map((p, idx) => {
        const name = cleanText(p.name, 140) || `Produto ${idx + 1}`;
        const priceCents =
          typeof p.priceCents === 'number' && Number.isFinite(p.priceCents) && p.priceCents >= 0
            ? Math.round(p.priceCents)
            : 0;
        const stock =
          typeof p.stock === 'number' && Number.isFinite(p.stock) && p.stock >= 0
            ? Math.round(p.stock)
            : 0;
        return {
          id: cleanText(p.id, 60) || `prod-${crypto.randomBytes(4).toString('hex')}`,
          name,
          slug: slugify(cleanText(p.slug, 160) || name),
          categoryId: cleanText(p.categoryId, 60),
          imageUrl: sanitizeSafeUrl(p.imageUrl, true),
          mobileImageUrl: sanitizeSafeUrl(p.mobileImageUrl, true),
          imageAlt: cleanText(p.imageAlt, 200),
          shortDescription: cleanText(p.shortDescription, 300),
          fullDescription: cleanText(p.fullDescription, 4000),
          price: cleanText(p.price, 40),
          priceCents,
          stock,
          buttonText: cleanText(p.buttonText, 50) || 'Solicitar orçamento',
          buttonType: p.buttonType === 'checkout' ? 'checkout' : 'whatsapp',
          destinationUrl: cleanText(p.destinationUrl, 1000),
          whatsappMessage: cleanText(p.whatsappMessage, 400),
          active: Boolean(p.active),
          displayOrder: typeof p.displayOrder === 'number' && Number.isFinite(p.displayOrder) ? p.displayOrder : idx + 1,
          seoTitle: cleanText(p.seoTitle, 120),
          seoDescription: cleanText(p.seoDescription, 220),
          isDemo: Boolean(p.isDemo),
        };
      })
    : current.products;

  const secondaryBanners: StoreData['secondaryBanners'] = Array.isArray(input.secondaryBanners)
    ? input.secondaryBanners.slice(0, 4).map((b, idx) => ({
        id: cleanText(b.id, 60) || `sec-${idx + 1}`,
        slotLabel: cleanText(b.slotLabel, 60) || `Banner Secundário ${idx + 1} (4:3)`,
        imageUrl: sanitizeSafeUrl(b.imageUrl, true),
        mobileImageUrl: sanitizeSafeUrl(b.mobileImageUrl, true),
        altText: cleanText(b.altText, 200),
        targetUrl: sanitizeSafeUrl(b.targetUrl, true),
        openInNewTab: Boolean(b.openInNewTab),
        displayOrder: typeof b.displayOrder === 'number' && Number.isFinite(b.displayOrder) ? b.displayOrder : idx + 1,
        active: Boolean(b.active),
        isDemo: Boolean(b.isDemo),
      }))
    : current.secondaryBanners;

  const blogPosts: StoreData['blogPosts'] = Array.isArray(input.blogPosts)
    ? input.blogPosts.slice(0, 200).map((post, idx) => {
        const title = cleanText(post.title, 180) || `Artigo ${idx + 1}`;
        return {
          id: cleanText(post.id, 60) || `blog-${crypto.randomBytes(4).toString('hex')}`,
          title,
          slug: slugify(cleanText(post.slug, 180) || title),
          coverImageUrl: sanitizeSafeUrl(post.coverImageUrl, true),
          coverMobileImageUrl: sanitizeSafeUrl(post.coverMobileImageUrl, true),
          coverImageAlt: cleanText(post.coverImageAlt, 200),
          homeImageUrl: sanitizeSafeUrl(post.homeImageUrl, true),
          homeMobileImageUrl: sanitizeSafeUrl(post.homeMobileImageUrl, true),
          summary: cleanText(post.summary, 400),
          content: cleanText(post.content, 20000),
          publishedAt: cleanText(post.publishedAt, 40),
          status: post.status === 'published' ? 'published' : 'draft',
          seoTitle: cleanText(post.seoTitle, 120),
          seoDescription: cleanText(post.seoDescription, 220),
          isDemo: Boolean(post.isDemo),
        };
      })
    : current.blogPosts;

  const artistIn = input.artist ?? current.artist;
  const artist: StoreData['artist'] = {
    photoUrl: sanitizeSafeUrl(artistIn.photoUrl, true),
    photoMobileUrl: sanitizeSafeUrl(artistIn.photoMobileUrl, true),
    photoAlt: cleanText(artistIn.photoAlt, 200),
    title: cleanText(artistIn.title, 160),
    subtitle: cleanText(artistIn.subtitle, 180),
    biography: cleanText(artistIn.biography, 5000),
    history: cleanText(artistIn.history, 5000),
    creativeProcess: cleanText(artistIn.creativeProcess, 5000),
    additionalText: cleanText(artistIn.additionalText, 3000),
    showOnHome: Boolean(artistIn.showOnHome),
    seoTitle: cleanText(artistIn.seoTitle, 120),
    seoDescription: cleanText(artistIn.seoDescription, 220),
    isDemo: Boolean(artistIn.isDemo),
  };

  const contactIn = input.contact ?? current.contact;
  const contact: StoreData['contact'] = {
    address: cleanText(contactIn.address, 300),
    phone: cleanText(contactIn.phone, 50),
    email: cleanText(contactIn.email, 140),
    whatsappNumber: cleanText(contactIn.whatsappNumber, 40),
    whatsappMessage: cleanText(contactIn.whatsappMessage, 400),
    whatsappButtonText: cleanText(contactIn.whatsappButtonText, 60) || 'Conversar pelo WhatsApp',
    businessHours: cleanText(contactIn.businessHours, 160),
    socialLinks: Array.isArray(contactIn.socialLinks)
      ? contactIn.socialLinks.slice(0, 12).map((s, idx) => ({
          id: cleanText(s.id, 60) || `soc-${idx + 1}`,
          platform: cleanText(s.platform, 40) || 'Rede Social',
          label: cleanText(s.label, 60) || cleanText(s.platform, 40) || 'Perfil',
          url: sanitizeSafeUrl(s.url, false),
          active: Boolean(s.active),
        }))
      : current.contact.socialLinks,
    seoTitle: cleanText(contactIn.seoTitle, 120),
    seoDescription: cleanText(contactIn.seoDescription, 220),
  };

  const footerIn = input.footer ?? current.footer;
  const defaultSectionOrder: StoreData['footer']['sectionOrder'] = ['brand', 'navigation', 'contact', 'social'];
  const validSections = new Set<string>(defaultSectionOrder);
  const rawOrder = Array.isArray(footerIn.sectionOrder) ? footerIn.sectionOrder : current.footer.sectionOrder;
  const uniqueOrder: StoreData['footer']['sectionOrder'] = [];
  for (const s of rawOrder) {
    if (validSections.has(s) && !uniqueOrder.includes(s)) {
      uniqueOrder.push(s);
    }
  }
  for (const s of defaultSectionOrder) {
    if (!uniqueOrder.includes(s)) {
      uniqueOrder.push(s);
    }
  }

  const footer: StoreData['footer'] = {
    logoUrl: sanitizeSafeUrl(footerIn.logoUrl, true),
    logoMobileUrl: sanitizeSafeUrl(footerIn.logoMobileUrl, true),
    logoAlt: cleanText(footerIn.logoAlt, 180),
    showLogo: Boolean(footerIn.showLogo),
    showAddress: Boolean(footerIn.showAddress),
    showPhone: Boolean(footerIn.showPhone),
    showEmail: Boolean(footerIn.showEmail),
    showWhatsapp: Boolean(footerIn.showWhatsapp),
    showNavigation: Boolean(footerIn.showNavigation),
    showSocialLinks: Boolean(footerIn.showSocialLinks),
    sectionOrder: uniqueOrder,
    navigationLinks: Array.isArray(footerIn.navigationLinks)
      ? footerIn.navigationLinks.slice(0, 20).map((l, idx) => ({
          id: cleanText(l.id, 60) || `fnav-${idx + 1}`,
          label: cleanText(l.label, 50) || 'Link',
          target: sanitizeSafeUrl(l.target, true) || '/',
          order: typeof l.order === 'number' && Number.isFinite(l.order) ? l.order : idx + 1,
          visible: Boolean(l.visible),
        }))
      : current.footer.navigationLinks,
    copyrightText: cleanText(footerIn.copyrightText, 240),
    customNote: cleanText(footerIn.customNote, 240),
  };

  const settingsIn = input.settings ?? current.settings;
  const settings: StoreData['settings'] = {
    globalSeoTitle: cleanText(settingsIn.globalSeoTitle, 120) || current.settings.globalSeoTitle,
    globalSeoDescription: cleanText(settingsIn.globalSeoDescription, 220),
    defaultWhatsappNumber: cleanText(settingsIn.defaultWhatsappNumber, 40),
    defaultWhatsappTemplate: cleanText(settingsIn.defaultWhatsappTemplate, 400) || 'Olá! Tenho interesse no produto: {produto}',
    homeProductsPerCategory: 3, // Strictly enforced at 3 per specification §6
    homeBlogPostsCount:
      typeof settingsIn.homeBlogPostsCount === 'number' && settingsIn.homeBlogPostsCount >= 1 && settingsIn.homeBlogPostsCount <= 6
        ? Math.round(settingsIn.homeBlogPostsCount)
        : 2,
    itemsPerCategoryPage:
      typeof settingsIn.itemsPerCategoryPage === 'number' && settingsIn.itemsPerCategoryPage >= 3 && settingsIn.itemsPerCategoryPage <= 36
        ? Math.round(settingsIn.itemsPerCategoryPage)
        : 9,
    blogSeoTitle: cleanText(settingsIn.blogSeoTitle, 120),
    blogSeoDescription: cleanText(settingsIn.blogSeoDescription, 220),
  };

  const siteTextsIn = input.siteTexts ?? current.siteTexts;
  const siteTexts: SiteTexts = { ...DEFAULT_SITE_TEXTS };
  if (siteTextsIn && typeof siteTextsIn === 'object') {
    (Object.keys(DEFAULT_SITE_TEXTS) as Array<keyof SiteTexts>).forEach((key) => {
      const cleaned = cleanText(siteTextsIn[key], 300);
      siteTexts[key] = cleaned || DEFAULT_SITE_TEXTS[key];
    });
  }

  return {
    header,
    heroBanners,
    heroSlider,
    categories,
    products,
    secondaryBanners,
    blogPosts,
    artist,
    contact,
    footer,
    settings,
    siteTexts,
  };
}

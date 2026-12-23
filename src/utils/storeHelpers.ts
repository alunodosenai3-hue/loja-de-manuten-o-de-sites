import type { ContactConfig, GeneralSettings, Product } from '../types/store';

export function isSafeHref(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function normalizeWhatsappDigits(raw: string): string {
  return (raw || '').replace(/\D+/g, '');
}

export function buildWhatsappUrl(phoneOrUrl: string, messageTemplate: string, productName?: string): string {
  const raw = (phoneOrUrl || '').trim();
  const resolvedMsg = (messageTemplate || 'Olá! Tenho interesse no serviço: {produto}').replace(
    /\{produto\}/gi,
    productName || 'criação e manutenção de sites',
  );

  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const parsed = new URL(raw);
      if (parsed.hostname.includes('wa.me') || parsed.hostname.includes('whatsapp.com')) {
        if (!parsed.searchParams.has('text') && resolvedMsg) {
          parsed.searchParams.set('text', resolvedMsg);
        }
        return parsed.toString();
      }
      return raw;
    } catch {
      return '';
    }
  }

  const digits = normalizeWhatsappDigits(raw);
  if (!digits) return '';
  const withCountry = digits.length <= 11 && !digits.startsWith('55') ? `55${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(resolvedMsg)}`;
}

export function resolveProductAction(
  product: Product,
  contact: ContactConfig,
  settings: GeneralSettings,
): { href: string; external: boolean; configured: boolean; channelLabel: string } {
  if (product.buttonType === 'checkout') {
    const valid = isSafeHref(product.destinationUrl);
    return {
      href: valid ? product.destinationUrl.trim() : '',
      external: product.destinationUrl.trim().startsWith('http'),
      configured: valid,
      channelLabel: 'Checkout externo',
    };
  }

  // WhatsApp mode: prefer product destinationUrl, fallback to store contact/default WhatsApp
  const targetPhone =
    product.destinationUrl.trim() ||
    contact.whatsappNumber.trim() ||
    settings.defaultWhatsappNumber.trim();
  const template = product.whatsappMessage.trim() || settings.defaultWhatsappTemplate;
  const waUrl = buildWhatsappUrl(targetPhone, template, product.name);
  return {
    href: waUrl,
    external: true,
    configured: Boolean(waUrl),
    channelLabel: 'WhatsApp de atendimento',
  };
}

export function formatPriceDisplay(price: string): string {
  const trimmed = (price || '').trim();
  if (!trimmed) return '';
  if (trimmed.toUpperCase().startsWith('R$')) return trimmed;
  return `R$ ${trimmed}`;
}

export function formatPriceCents(cents: number | undefined | null): string {
  if (typeof cents !== 'number' || !Number.isFinite(cents) || cents <= 0) return '';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

export function parsePriceInputToCents(raw: string): number {
  const cleaned = (raw || '').replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function formatProductPrice(product: Pick<Product, 'price' | 'priceCents'>): string {
  if (typeof product.priceCents === 'number' && product.priceCents > 0) {
    return formatPriceCents(product.priceCents);
  }
  return formatPriceDisplay(product.price);
}

export function updateDocumentSeo(meta: {
  title: string;
  description?: string;
  image?: string;
}): void {
  if (typeof document === 'undefined') return;
  document.title = meta.title;

  const setMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  if (meta.description !== undefined) {
    setMeta('meta[name="description"]', 'name', 'description', meta.description);
    setMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  }
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
  if (meta.image) {
    const absImage = meta.image.startsWith('http')
      ? meta.image
      : `${window.location.origin}${meta.image.startsWith('/') ? '' : '/'}${meta.image}`;
    setMeta('meta[property="og:image"]', 'property', 'og:image', absImage);
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

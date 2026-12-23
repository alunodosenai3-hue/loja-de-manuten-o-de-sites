import { z } from 'zod';

const safeUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => {
      if (!value) return true;
      if (value.startsWith('/') && !value.startsWith('//')) return true;
      try {
        const parsed = new URL(value);
        return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
      } catch {
        return false;
      }
    },
    { message: 'URL inválida ou protocolo não permitido.' },
  );

const externalOnlyUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
      } catch {
        return false;
      }
    },
    { message: 'Informe uma URL completa iniciada com https:// ou http://.' },
  );

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Cor hexadecimal inválida.');

export const loginSchema = z.object({
  action: z.enum(['login', 'logout']).optional(),
  username: z.string().trim().max(120).optional().default(''),
  password: z.string().min(1, 'Informe a senha de acesso.').max(200).optional().default(''),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome completo.').max(120),
  email: z.string().trim().email('Informe um endereço de e-mail válido.').max(140),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(5, 'Escreva uma mensagem com pelo menos 5 caracteres.').max(2500),
});

export const productInputSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  name: z.string().trim().min(2, 'Informe o nome do produto ou serviço.').max(140),
  slug: z.string().trim().max(160).optional().default(''),
  categoryId: z.string().trim().min(1, 'Selecione uma categoria.').max(80),
  imageUrl: safeUrlSchema.optional().default(''),
  mobileImageUrl: safeUrlSchema.optional().default(''),
  imageAlt: z.string().trim().max(200).optional().default(''),
  shortDescription: z.string().trim().max(300).optional().default(''),
  fullDescription: z.string().trim().max(4000).optional().default(''),
  price: z.string().trim().max(40).optional().default(''),
  priceCents: z.number().int().min(0, 'O preço não pode ser negativo.').max(100_000_000).optional().default(0),
  stock: z.number().int().min(0, 'O estoque não pode ser negativo.').max(1_000_000).optional().default(0),
  buttonText: z.string().trim().max(50).optional().default('Solicitar orçamento'),
  buttonType: z.enum(['checkout', 'whatsapp']).optional().default('whatsapp'),
  destinationUrl: z.string().trim().max(1000).optional().default(''),
  whatsappMessage: z.string().trim().max(400).optional().default(''),
  active: z.boolean().optional().default(true),
  displayOrder: z.number().int().min(0).max(10_000).optional().default(1),
  seoTitle: z.string().trim().max(120).optional().default(''),
  seoDescription: z.string().trim().max(220).optional().default(''),
  isDemo: z.boolean().optional().default(false),
});

export const productPatchSchema = productInputSchema.partial();

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1, 'Produto inválido.').max(80),
        quantity: z.number().int().min(1, 'Quantidade mínima é 1.').max(100, 'Quantidade máxima por item é 100.'),
      }),
    )
    .min(1, 'Adicione ao menos um item ao pedido.')
    .max(20, 'Limite máximo de 20 itens por pedido.'),
  customerName: z.string().trim().min(2, 'Informe seu nome completo.').max(120),
  customerEmail: z.string().trim().email('Informe um e-mail válido.').max(140),
  customerPhone: z.string().trim().min(8, 'Informe um telefone ou WhatsApp válido.').max(40),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const updateOrderStatusSchema = z.object({
  id: z.string().trim().min(1).max(80),
  status: z.enum(['pendente', 'confirmado', 'cancelado']),
});

export const updateMessageReadSchema = z.object({
  read: z.boolean(),
});

export const deleteBlobSchema = z.object({
  url: z
    .string()
    .trim()
    .url('URL do arquivo inválida.')
    .refine(
      (value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'https:' && parsed.hostname.endsWith('.blob.vercel-storage.com');
        } catch {
          return false;
        }
      },
      { message: 'Apenas imagens do Vercel Blob podem ser removidas por esta rota.' },
    ),
});

export const cleanupBlobsSchema = z.object({
  action: z.literal('cleanup'),
  urls: z
    .array(
      z
        .string()
        .trim()
        .url('URL de arquivo inválida.')
        .refine(
          (value) => {
            try {
              const parsed = new URL(value);
              return parsed.protocol === 'https:' && parsed.hostname.endsWith('.blob.vercel-storage.com');
            } catch {
              return false;
            }
          },
          { message: 'Somente URLs do Vercel Blob são permitidas.' },
        ),
    )
    .min(1, 'Selecione ao menos um arquivo para remover.')
    .max(500, 'Limite máximo de 500 arquivos por vez.'),
});

export const categoryDeleteSchema = z.object({
  id: z.string().trim().min(1, 'Informe o ID da categoria.').max(80),
  mode: z.enum(['move', 'delete']),
  targetCategoryId: z.string().trim().max(80).optional(),
});

export const storeDataSchema = z.object({
  header: z.object({
    storeName: z.string().trim().min(1).max(120),
    logoUrl: safeUrlSchema.optional().default(''),
    logoMobileUrl: safeUrlSchema.optional().default(''),
    logoAlt: z.string().trim().max(180).optional().default(''),
    backgroundColor: hexColorSchema.optional().default('#FFFCF7'),
    textColor: hexColorSchema.optional().default('#1F1C18'),
    accentColor: hexColorSchema.optional().default('#F59E0B'),
    secondaryAccentColor: hexColorSchema.optional().default('#0284C7'),
    announcementText: z.string().trim().max(220).optional().default(''),
    menuItems: z.array(
      z.object({
        id: z.string().trim().max(60),
        label: z.string().trim().max(40),
        target: z.string().trim().max(1000),
        order: z.number().finite(),
        visible: z.boolean(),
        isSystem: z.boolean().optional(),
      }),
    ).max(15),
  }),
  heroBanners: z.array(
    z.object({
      id: z.string().trim().max(60),
      slotLabel: z.string().trim().max(60),
      imageUrl: safeUrlSchema.optional().default(''),
      mobileImageUrl: safeUrlSchema.optional().default(''),
      altText: z.string().trim().max(200).optional().default(''),
      title: z.string().trim().max(140).optional().default(''),
      description: z.string().trim().max(320).optional().default(''),
      buttonText: z.string().trim().max(50).optional().default(''),
      targetUrl: safeUrlSchema.optional().default(''),
      openInNewTab: z.boolean().optional(),
      displayOrder: z.number().finite(),
      active: z.boolean(),
      isDemo: z.boolean(),
    }),
  ).max(3),
  heroSlider: z.object({
    autoplay: z.boolean(),
    intervalMs: z.number().min(2000).max(15000),
    showArrows: z.boolean(),
    showDots: z.boolean(),
    showPauseButton: z.boolean(),
  }),
  categories: z.array(
    z.object({
      id: z.string().trim().max(60),
      name: z.string().trim().min(1).max(80),
      slug: z.string().trim().max(100).optional().default(''),
      description: z.string().trim().max(500).optional().default(''),
      viewMoreButtonText: z.string().trim().max(60).optional().default('Ver mais serviços'),
      displayOrder: z.number().finite(),
      showOnHome: z.boolean(),
      active: z.boolean(),
      seoTitle: z.string().trim().max(120).optional().default(''),
      seoDescription: z.string().trim().max(220).optional().default(''),
      isDemo: z.boolean(),
    }),
  ).max(50),
  products: z.array(productInputSchema).max(500),
  secondaryBanners: z.array(
    z.object({
      id: z.string().trim().max(60),
      slotLabel: z.string().trim().max(60),
      imageUrl: safeUrlSchema.optional().default(''),
      mobileImageUrl: safeUrlSchema.optional().default(''),
      altText: z.string().trim().max(200).optional().default(''),
      targetUrl: safeUrlSchema.optional().default(''),
      openInNewTab: z.boolean().optional(),
      displayOrder: z.number().finite(),
      active: z.boolean(),
      isDemo: z.boolean(),
    }),
  ).max(4),
  blogPosts: z.array(
    z.object({
      id: z.string().trim().max(60),
      title: z.string().trim().min(1).max(180),
      slug: z.string().trim().max(180).optional().default(''),
      coverImageUrl: safeUrlSchema.optional().default(''),
      coverMobileImageUrl: safeUrlSchema.optional().default(''),
      coverImageAlt: z.string().trim().max(200).optional().default(''),
      homeImageUrl: safeUrlSchema.optional().default(''),
      homeMobileImageUrl: safeUrlSchema.optional().default(''),
      summary: z.string().trim().max(400).optional().default(''),
      content: z.string().trim().max(20000).optional().default(''),
      publishedAt: z.string().trim().max(40).optional().default(''),
      status: z.enum(['published', 'draft']),
      seoTitle: z.string().trim().max(120).optional().default(''),
      seoDescription: z.string().trim().max(220).optional().default(''),
      isDemo: z.boolean(),
    }),
  ).max(200),
  artist: z.object({
    photoUrl: safeUrlSchema.optional().default(''),
    photoMobileUrl: safeUrlSchema.optional().default(''),
    photoAlt: z.string().trim().max(200).optional().default(''),
    title: z.string().trim().max(160).optional().default(''),
    subtitle: z.string().trim().max(180).optional().default(''),
    biography: z.string().trim().max(5000).optional().default(''),
    history: z.string().trim().max(5000).optional().default(''),
    creativeProcess: z.string().trim().max(5000).optional().default(''),
    additionalText: z.string().trim().max(3000).optional().default(''),
    showOnHome: z.boolean(),
    seoTitle: z.string().trim().max(120).optional().default(''),
    seoDescription: z.string().trim().max(220).optional().default(''),
    isDemo: z.boolean(),
  }),
  contact: z.object({
    address: z.string().trim().max(300).optional().default(''),
    phone: z.string().trim().max(50).optional().default(''),
    email: z.string().trim().max(140).optional().default(''),
    whatsappNumber: z.string().trim().max(40).optional().default(''),
    whatsappMessage: z.string().trim().max(400).optional().default(''),
    whatsappButtonText: z.string().trim().max(60).optional().default('Falar pelo WhatsApp'),
    businessHours: z.string().trim().max(160).optional().default(''),
    socialLinks: z.array(
      z.object({
        id: z.string().trim().max(60),
        platform: z.string().trim().max(40),
        label: z.string().trim().max(60),
        url: externalOnlyUrlSchema,
        active: z.boolean(),
      }),
    ).max(12),
    seoTitle: z.string().trim().max(120).optional().default(''),
    seoDescription: z.string().trim().max(220).optional().default(''),
  }),
  footer: z.object({
    logoUrl: safeUrlSchema.optional().default(''),
    logoMobileUrl: safeUrlSchema.optional().default(''),
    logoAlt: z.string().trim().max(180).optional().default(''),
    showLogo: z.boolean(),
    showAddress: z.boolean(),
    showPhone: z.boolean(),
    showEmail: z.boolean(),
    showWhatsapp: z.boolean(),
    showNavigation: z.boolean(),
    showSocialLinks: z.boolean(),
    sectionOrder: z.array(z.enum(['brand', 'navigation', 'contact', 'social'])),
    navigationLinks: z.array(
      z.object({
        id: z.string().trim().max(60),
        label: z.string().trim().max(50),
        target: safeUrlSchema.optional().default('/'),
        order: z.number().finite(),
        visible: z.boolean(),
      }),
    ).max(20),
    copyrightText: z.string().trim().max(240).optional().default(''),
    customNote: z.string().trim().max(240).optional().default(''),
  }),
  settings: z.object({
    globalSeoTitle: z.string().trim().min(1).max(120),
    globalSeoDescription: z.string().trim().max(220).optional().default(''),
    defaultWhatsappNumber: z.string().trim().max(40).optional().default(''),
    defaultWhatsappTemplate: z.string().trim().max(400).optional().default(''),
    homeProductsPerCategory: z.number().optional().default(3),
    homeBlogPostsCount: z.number().min(1).max(6).optional().default(2),
    itemsPerCategoryPage: z.number().min(3).max(36).optional().default(9),
    blogSeoTitle: z.string().trim().max(120).optional().default(''),
    blogSeoDescription: z.string().trim().max(220).optional().default(''),
  }),
  siteTexts: z.record(z.string(), z.string().trim().max(300)).optional(),
});

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return 'Dados inválidos enviados na requisição.';
  return first.message || 'Verifique os campos preenchidos.';
}

export function slugifyText(input: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || `item-${Date.now().toString(36)}`;
}

export function parsePriceToCents(priceStr: string | undefined): number {
  if (!priceStr) return 0;
  const cleaned = priceStr.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function formatCentsToPriceString(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

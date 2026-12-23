import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Product } from '../src/types/store.js';
import { getAuthenticatedAdmin, requireAdmin } from './_lib/auth.js';
import { isRedisConfigured } from './_lib/env.js';
import { getQueryParam, readJsonBody, sendJson, setNoStore } from './_lib/http.js';
import { listAllProducts, upsertProduct } from './_lib/redis.js';
import {
  formatCentsToPriceString,
  formatZodError,
  productInputSchema,
  slugifyText,
} from './_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN.',
    });
    return;
  }

  if (method === 'GET') {
    try {
      setNoStore(res);
      const categoryFilter = getQueryParam(req, 'category');
      const includeInactiveParam = getQueryParam(req, 'includeInactive') === '1';
      const search = getQueryParam(req, 'q').trim().toLowerCase();

      const admin = includeInactiveParam ? await getAuthenticatedAdmin(req) : null;
      const showAll = Boolean(includeInactiveParam && admin);

      let products = await listAllProducts();
      if (!showAll) {
        products = products.filter((p) => p.active);
      }
      if (categoryFilter) {
        products = products.filter((p) => p.categoryId === categoryFilter);
      }
      if (search) {
        products = products.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.shortDescription.toLowerCase().includes(search),
        );
      }

      sendJson(res, 200, { products });
    } catch (err) {
      console.error('[GET /api/products] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao listar os produtos.' });
    }
    return;
  }

  if (method === 'POST') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      const body = await readJsonBody(req);
      const parsed = productInputSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      const data = parsed.data;
      const product: Product = {
        id: data.id || `prod-${crypto.randomUUID()}`,
        name: data.name,
        slug: slugifyText(data.slug || data.name),
        categoryId: data.categoryId,
        imageUrl: data.imageUrl,
        mobileImageUrl: data.mobileImageUrl,
        imageAlt: data.imageAlt,
        shortDescription: data.shortDescription,
        fullDescription: data.fullDescription,
        priceCents: data.priceCents,
        price: data.price || formatCentsToPriceString(data.priceCents),
        stock: data.stock,
        buttonText: data.buttonText,
        buttonType: data.buttonType,
        destinationUrl: data.destinationUrl,
        whatsappMessage: data.whatsappMessage,
        active: data.active,
        displayOrder: data.displayOrder,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        isDemo: data.isDemo,
      };

      const saved = await upsertProduct(product);
      sendJson(res, 201, { ok: true, product: saved });
    } catch (err) {
      console.error('[POST /api/products] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Erro ao cadastrar o produto.',
      });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

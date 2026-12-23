import type { IncomingMessage, ServerResponse } from 'node:http';
import type { SiteTexts, StoreData } from '../src/types/store.js';
import { DEFAULT_SITE_TEXTS } from '../src/utils/siteTexts.js';
import { requireAdmin } from './_lib/auth.js';
import { cleanupRemovedBlobs, deleteBlobsStrict } from './_lib/blob.js';
import { isRedisConfigured } from './_lib/env.js';
import { getQueryParam, readJsonBody, sendJson, setNoStore } from './_lib/http.js';
import {
  deleteCategoryWithMode,
  deleteContactMessageRedis,
  getStoreState,
  listContactMessagesRedis,
  listOrders,
  saveStoreState,
  setContactMessageReadRedis,
} from './_lib/redis.js';
import {
  categoryDeleteSchema,
  formatCentsToPriceString,
  formatZodError,
  slugifyText,
  storeDataSchema,
  updateMessageReadSchema,
} from './_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN.',
    });
    return;
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const resource = getQueryParam(req, 'resource');
  const id = getQueryParam(req, 'id').trim();

  // Category delete (move products OR cascade delete products + Blob images)
  if (resource === 'category' && method === 'DELETE') {
    const mode = getQueryParam(req, 'mode');
    const targetCategoryId = getQueryParam(req, 'targetCategoryId').trim() || undefined;
    const parsed = categoryDeleteSchema.safeParse({ id, mode, targetCategoryId });
    if (!parsed.success) {
      sendJson(res, 400, { error: formatZodError(parsed.error) });
      return;
    }

    try {
      const outcome = await deleteCategoryWithMode(
        parsed.data.id,
        parsed.data.mode,
        parsed.data.targetCategoryId,
      );
      if (!outcome.ok) {
        sendJson(res, outcome.status, { error: outcome.error });
        return;
      }

      const blobResult =
        outcome.removedImageUrls.length > 0
          ? await deleteBlobsStrict(outcome.removedImageUrls)
          : { deleted: [], failed: [] };

      sendJson(res, 200, {
        ok: true,
        store: outcome.store,
        movedCount: outcome.movedCount,
        deletedProductsCount: outcome.deletedProductsCount,
        failedBlobUrls: blobResult.failed,
      });
    } catch (err) {
      console.error('[DELETE /api/admin?resource=category] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao excluir a categoria.' });
    }
    return;
  }

  // Contact messages sub-resource
  if (resource === 'messages') {
    if (method === 'GET') {
      setNoStore(res);
      const messages = await listContactMessagesRedis(100);
      sendJson(res, 200, { messages });
      return;
    }

    if (method === 'PATCH') {
      if (!id) {
        sendJson(res, 400, { error: 'Informe o identificador da mensagem.' });
        return;
      }
      const body = await readJsonBody(req, 16 * 1024);
      const parsed = updateMessageReadSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }
      const updated = await setContactMessageReadRedis(id, parsed.data.read);
      if (!updated) {
        sendJson(res, 404, { error: 'Mensagem não encontrada.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === 'DELETE') {
      if (!id) {
        sendJson(res, 400, { error: 'Informe o identificador da mensagem.' });
        return;
      }
      const removed = await deleteContactMessageRedis(id);
      if (!removed) {
        sendJson(res, 404, { error: 'Mensagem não encontrada.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    res.setHeader('Allow', 'GET, PATCH, DELETE');
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  // Full store CMS resource
  if (method === 'GET') {
    try {
      setNoStore(res);
      const [store, messages, orders] = await Promise.all([
        getStoreState(),
        listContactMessagesRedis(100),
        listOrders(100),
      ]);
      sendJson(res, 200, { store, messages, orders });
    } catch (err) {
      console.error('[GET /api/admin] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao carregar o painel administrativo.' });
    }
    return;
  }

  if (method === 'PUT') {
    try {
      const body = await readJsonBody(req, 4 * 1024 * 1024);
      const parsed = storeDataSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      const previous = await getStoreState();
      const input = parsed.data;

      // Normalize sectionOrder uniquely
      const defaultOrder: StoreData['footer']['sectionOrder'] = ['brand', 'navigation', 'contact', 'social'];
      const uniqueOrder: StoreData['footer']['sectionOrder'] = [];
      for (const s of input.footer.sectionOrder) {
        if (!uniqueOrder.includes(s)) uniqueOrder.push(s);
      }
      for (const s of defaultOrder) {
        if (!uniqueOrder.includes(s)) uniqueOrder.push(s);
      }

      const mergedTexts: SiteTexts = { ...DEFAULT_SITE_TEXTS };
      if (input.siteTexts) {
        (Object.keys(DEFAULT_SITE_TEXTS) as Array<keyof SiteTexts>).forEach((key) => {
          const val = input.siteTexts?.[key];
          mergedTexts[key] = val || DEFAULT_SITE_TEXTS[key];
        });
      }

      const nextStore: StoreData = {
        ...input,
        categories: input.categories.map((c) => ({
          ...c,
          slug: slugifyText(c.slug || c.name),
        })),
        products: input.products.map((p, idx) => ({
          ...p,
          id: p.id || `prod-${idx + 1}`,
          slug: slugifyText(p.slug || p.name),
          priceCents: p.priceCents ?? 0,
          price: p.price || formatCentsToPriceString(p.priceCents ?? 0),
          stock: p.stock ?? 0,
        })),
        blogPosts: input.blogPosts.map((post) => ({
          ...post,
          slug: slugifyText(post.slug || post.title),
        })),
        footer: {
          ...input.footer,
          sectionOrder: uniqueOrder,
        },
        settings: {
          ...input.settings,
          homeProductsPerCategory: 3,
        },
        siteTexts: mergedTexts,
      };

      // 1. Save permanently in Redis (no TTL)
      const saved = await saveStoreState(nextStore);

      // 2. Delete replaced/removed Blob images ONLY AFTER Redis save succeeded
      const blobCleanup = await cleanupRemovedBlobs(previous, saved);

      sendJson(res, 200, {
        ok: true,
        store: saved,
        failedBlobUrls: blobCleanup.failed,
      });
    } catch (err) {
      console.error('[PUT /api/admin] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Erro ao salvar os dados da loja.',
      });
    }
    return;
  }

  res.setHeader('Allow', 'GET, PUT, DELETE');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

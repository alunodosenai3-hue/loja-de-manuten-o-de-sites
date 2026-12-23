import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Product } from '../../src/types/store.js';
import { getAuthenticatedAdmin, requireAdmin } from '../_lib/auth.js';
import { deleteBlobsStrict } from '../_lib/blob.js';
import { isRedisConfigured } from '../_lib/env.js';
import { extractDynamicIdFromUrl, readJsonBody, sendJson, setNoStore } from '../_lib/http.js';
import { deleteProductById, getProductByIdOrSlug, upsertProduct } from '../_lib/redis.js';
import {
  formatCentsToPriceString,
  formatZodError,
  productPatchSchema,
  slugifyText,
} from '../_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN.',
    });
    return;
  }

  const idOrSlug = extractDynamicIdFromUrl(req, '/api/products').trim();
  if (!idOrSlug || idOrSlug.length > 160) {
    sendJson(res, 400, { error: 'Identificador do produto inválido.' });
    return;
  }

  if (method === 'GET') {
    try {
      setNoStore(res);
      const product = await getProductByIdOrSlug(idOrSlug);
      if (!product) {
        sendJson(res, 404, { error: 'Produto não encontrado.' });
        return;
      }
      if (!product.active) {
        const admin = await getAuthenticatedAdmin(req);
        if (!admin) {
          sendJson(res, 404, { error: 'Produto não encontrado.' });
          return;
        }
      }
      sendJson(res, 200, { product });
    } catch (err) {
      console.error('[GET /api/products/[id]] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao carregar o produto.' });
    }
    return;
  }

  if (method === 'PUT' || method === 'PATCH') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      const existing = await getProductByIdOrSlug(idOrSlug);
      if (!existing) {
        sendJson(res, 404, { error: 'Produto não encontrado.' });
        return;
      }

      const body = await readJsonBody(req);
      const parsed = productPatchSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      const patch = parsed.data;
      const nextPriceCents =
        patch.priceCents !== undefined ? patch.priceCents : existing.priceCents ?? 0;

      const updated: Product = {
        ...existing,
        ...patch,
        id: existing.id,
        slug: patch.slug ? slugifyText(patch.slug) : existing.slug,
        priceCents: nextPriceCents,
        price:
          patch.price !== undefined
            ? patch.price
            : patch.priceCents !== undefined
              ? formatCentsToPriceString(nextPriceCents)
              : existing.price,
        stock: patch.stock !== undefined ? patch.stock : existing.stock ?? 0,
      };

      const saved = await upsertProduct(updated);

      // Delete old Vercel Blob images strictly AFTER Redis save succeeded
      const removedUrls: string[] = [];
      if (existing.imageUrl && existing.imageUrl !== saved.imageUrl) {
        removedUrls.push(existing.imageUrl);
      }
      if (existing.mobileImageUrl && existing.mobileImageUrl !== saved.mobileImageUrl) {
        removedUrls.push(existing.mobileImageUrl);
      }
      const blobResult = await deleteBlobsStrict(removedUrls);

      sendJson(res, 200, {
        ok: true,
        product: saved,
        failedBlobUrls: blobResult.failed,
      });
    } catch (err) {
      console.error('[PUT /api/products/[id]] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Erro ao atualizar o produto.',
      });
    }
    return;
  }

  if (method === 'DELETE') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      // 1. Check product and delete associated Blob images FIRST (if Blob fails, keep Redis record so reference isn't lost!)
      const existing = await getProductByIdOrSlug(idOrSlug);
      if (!existing) {
        sendJson(res, 404, { error: 'Produto não encontrado.' });
        return;
      }

      const imageUrls = [existing.imageUrl, existing.mobileImageUrl].filter(Boolean) as string[];
      const blobResult = await deleteBlobsStrict(imageUrls);
      if (blobResult.failed.length > 0) {
        sendJson(res, 502, {
          ok: false,
          error: 'Não foi possível excluir uma ou mais imagens do produto no Vercel Blob. O produto foi mantido para você tentar novamente sem perder as referências.',
          failedBlobUrls: blobResult.failed,
        });
        return;
      }

      // 2. Delete product record from all Redis hashes, indexes, and store:state
      const removed = await deleteProductById(existing.id);
      if (!removed) {
        sendJson(res, 404, { error: 'Produto não encontrado no Redis.' });
        return;
      }

      sendJson(res, 200, { ok: true, id: removed.id, deletedBlobUrls: blobResult.deleted });
    } catch (err) {
      console.error('[DELETE /api/products/[id]] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, { error: 'Erro ao excluir o produto.' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, PUT, PATCH, DELETE');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

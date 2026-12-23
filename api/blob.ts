import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { getAuthenticatedAdmin, requireAdmin, verifyCsrfForMutation } from './_lib/auth.js';
import {
  deleteBlobsStrict,
  findOrphanBlobs,
  ORPHAN_MIN_AGE_MS,
} from './_lib/blob.js';
import { isBlobConfigured, isRedisConfigured } from './_lib/env.js';
import { getQueryParam, readJsonBody, sendJson, setNoStore } from './_lib/http.js';
import { collectAllReferencedBlobUrls } from './_lib/redis.js';
import {
  cleanupBlobsSchema,
  deleteBlobSchema,
  formatZodError,
} from './_lib/schemas.js';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'POST').toUpperCase();

  if (!isBlobConfigured()) {
    sendJson(res, 503, {
      error: 'Vercel Blob não configurado. Defina BLOB_READ_WRITE_TOKEN nas variáveis de ambiente.',
    });
    return;
  }

  // Scan unused (orphan) files across all Blob list() pages, ignoring files newer than 24h
  if (method === 'GET') {
    const admin = await requireAdmin(req, res, { skipCsrf: true });
    if (!admin) return;

    const action = getQueryParam(req, 'action');
    if (action !== 'orphans') {
      sendJson(res, 400, { error: 'Ação inválida. Use ?action=orphans.' });
      return;
    }

    if (!isRedisConfigured()) {
      sendJson(res, 503, {
        error: 'Upstash Redis não configurado. Não é possível verificar referências salvas com segurança.',
      });
      return;
    }

    try {
      setNoStore(res);
      const referencedUrls = await collectAllReferencedBlobUrls();
      const report = await findOrphanBlobs(referencedUrls, Date.now(), ORPHAN_MIN_AGE_MS);
      sendJson(res, 200, report);
    } catch (err) {
      console.error('[GET /api/blob?action=orphans] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 500, {
        error: 'Não foi possível listar os arquivos do Vercel Blob. Tente novamente.',
      });
    }
    return;
  }

  if (method === 'POST') {
    try {
      const body = (await readJsonBody(req, 128 * 1024)) as Record<string, unknown>;

      // Confirmed cleanup of orphan Blob URLs
      if (body?.action === 'cleanup') {
        const admin = await requireAdmin(req, res);
        if (!admin) return;

        if (!isRedisConfigured()) {
          sendJson(res, 503, {
            error: 'Upstash Redis não configurado. Limpeza bloqueada para evitar apagar arquivos em uso.',
          });
          return;
        }

        const parsed = cleanupBlobsSchema.safeParse(body);
        if (!parsed.success) {
          sendJson(res, 400, { error: formatZodError(parsed.error) });
          return;
        }

        // Re-check references & 24h rule strictly on the server before deleting anything
        const referencedUrls = await collectAllReferencedBlobUrls();
        const report = await findOrphanBlobs(referencedUrls, Date.now(), ORPHAN_MIN_AGE_MS);
        const allowedOrphanSet = new Set(report.orphans.map((o) => o.url.trim()));

        const safeToDelete = parsed.data.urls.filter((u) => allowedOrphanSet.has(u.trim()));
        const skipped = parsed.data.urls.filter((u) => !allowedOrphanSet.has(u.trim()));

        if (safeToDelete.length === 0) {
          sendJson(res, 409, {
            error: 'Nenhum dos arquivos selecionados está elegível para exclusão (em uso no Redis ou enviado nas últimas 24 horas).',
            skipped,
          });
          return;
        }

        const result = await deleteBlobsStrict(safeToDelete);
        const status = result.failed.length > 0 ? 502 : 200;
        sendJson(res, status, {
          ok: result.failed.length === 0,
          deleted: result.deleted,
          failed: result.failed,
          skipped,
          error:
            result.failed.length > 0
              ? `Falha ao apagar ${result.failed.length} arquivo(s) no Vercel Blob. Tente novamente.`
              : undefined,
        });
        return;
      }

      // Direct upload handshake via @vercel/blob/client handleUpload()
      const uploadBody = body as unknown as HandleUploadBody;
      if (uploadBody?.type !== 'blob.upload-completed') {
        if (!verifyCsrfForMutation(req)) {
          sendJson(res, 403, { error: 'Origem da requisição não autorizada.' });
          return;
        }
        const admin = await getAuthenticatedAdmin(req);
        if (!admin) {
          sendJson(res, 401, {
            error: 'Acesso negado. Faça login no painel administrativo para enviar imagens.',
          });
          return;
        }
      }

      const jsonResponse = await handleUpload({
        body: uploadBody,
        request: req,
        onBeforeGenerateToken: async (pathname) => {
          const cleanName = pathname.toLowerCase();
          if (!/\.(jpg|jpeg|png|webp)$/.test(cleanName)) {
            throw new Error('Formato inválido. Envie apenas imagens JPG, PNG ou WebP.');
          }
          return {
            allowedContentTypes: ALLOWED_IMAGE_TYPES,
            maximumSizeInBytes: MAX_IMAGE_BYTES,
            addRandomSuffix: true,
          };
        },
        onUploadCompleted: async () => {
          // URLs are persisted only when the admin clicks Save and Redis confirms.
        },
      });

      sendJson(res, 200, jsonResponse);
    } catch (err) {
      console.error('[POST /api/blob] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Falha ao processar operação no Vercel Blob.',
      });
    }
    return;
  }

  if (method === 'DELETE') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      const body = (await readJsonBody(req, 64 * 1024)) as Record<string, unknown>;
      const urlsToDelete: string[] = [];

      if (Array.isArray(body?.urls)) {
        for (const item of body.urls) {
          const parsedOne = deleteBlobSchema.safeParse({ url: item });
          if (parsedOne.success) urlsToDelete.push(parsedOne.data.url);
        }
      } else {
        const parsed = deleteBlobSchema.safeParse(body);
        if (!parsed.success) {
          sendJson(res, 400, { error: formatZodError(parsed.error) });
          return;
        }
        urlsToDelete.push(parsed.data.url);
      }

      if (urlsToDelete.length === 0) {
        sendJson(res, 400, { error: 'Nenhuma URL válida informada para exclusão.' });
        return;
      }

      const result = await deleteBlobsStrict(urlsToDelete);
      if (result.failed.length > 0) {
        sendJson(res, 502, {
          ok: false,
          deleted: result.deleted,
          failed: result.failed,
          error: `Não foi possível excluir ${result.failed.length} arquivo(s) no Vercel Blob.`,
        });
        return;
      }

      sendJson(res, 200, { ok: true, deleted: result.deleted, failed: [] });
    } catch (err) {
      console.error('[DELETE /api/blob] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, { error: 'Erro ao remover imagem do armazenamento.' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

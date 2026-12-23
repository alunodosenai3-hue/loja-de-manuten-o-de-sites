import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { getAuthenticatedAdmin, requireAdmin, verifyCsrfForMutation } from './_lib/auth.js';
import { deleteBlobIfManaged } from './_lib/blob.js';
import { isBlobConfigured } from './_lib/env.js';
import { readJsonBody, sendJson } from './_lib/http.js';
import { deleteBlobSchema, formatZodError } from './_lib/schemas.js';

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

  if (method === 'POST') {
    try {
      const body = (await readJsonBody(req, 128 * 1024)) as HandleUploadBody;

      // Strictly require admin cookie + CSRF before issuing any upload token.
      // Vercel Blob's webhook callback (blob.upload-completed) is signed by Vercel
      // and does not carry browser cookies.
      if (body?.type !== 'blob.upload-completed') {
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
        body,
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
          // Upload persistence happens when the product or CMS record is saved.
        },
      });

      sendJson(res, 200, jsonResponse);
    } catch (err) {
      console.error('[POST /api/blob] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : 'Falha ao autorizar o upload da imagem.',
      });
    }
    return;
  }

  if (method === 'DELETE') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      const body = await readJsonBody(req, 16 * 1024);
      const parsed = deleteBlobSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      await deleteBlobIfManaged(parsed.data.url);
      sendJson(res, 200, { ok: true });
    } catch (err) {
      console.error('[DELETE /api/blob] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, { error: 'Erro ao remover imagem do armazenamento.' });
    }
    return;
  }

  res.setHeader('Allow', 'POST, DELETE');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

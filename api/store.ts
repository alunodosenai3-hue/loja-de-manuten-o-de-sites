import type { IncomingMessage, ServerResponse } from 'node:http';
import { isRedisConfigured } from './_lib/env.js';
import { sendJson, setNoStore } from './_lib/http.js';
import { buildPublicStoreView, getStoreState } from './_lib/redis.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN na Vercel.',
    });
    return;
  }

  try {
    setNoStore(res);
    const full = await getStoreState();
    sendJson(res, 200, buildPublicStoreView(full));
  } catch (err) {
    console.error('[GET /api/store] Erro:', err instanceof Error ? err.message : err);
    sendJson(res, 500, { error: 'Erro ao carregar os dados da loja.' });
  }
}

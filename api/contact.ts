import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isRedisConfigured } from './_lib/env.js';
import { getClientIp, readJsonBody, sendJson } from './_lib/http.js';
import { checkRateLimit } from './_lib/ratelimit.js';
import { saveContactMessageRedis } from './_lib/redis.js';
import { contactSchema, formatZodError } from './_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if ((req.method || 'POST').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Método não permitido.' });
    return;
  }

  if (!isRedisConfigured()) {
    sendJson(res, 503, {
      error: 'Banco de dados Redis não configurado. Defina KV_REST_API_URL e KV_REST_API_TOKEN.',
    });
    return;
  }

  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit('contact', ip);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSeconds));
      sendJson(res, 429, {
        error: `Muitas mensagens enviadas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
      });
      return;
    }

    const body = await readJsonBody(req, 32 * 1024);
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      sendJson(res, 400, { error: formatZodError(parsed.error) });
      return;
    }

    const saved = await saveContactMessageRedis({
      id: `msg-${crypto.randomUUID()}`,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      subject: parsed.data.subject || 'Contato pela loja virtual',
      message: parsed.data.message,
      createdAt: new Date().toISOString(),
    });

    sendJson(res, 201, {
      ok: true,
      id: saved.id,
      message: 'Mensagem registrada com sucesso. Nossa equipe poderá visualizá-la no painel administrativo.',
    });
  } catch (err) {
    console.error('[POST /api/contact] Erro:', err instanceof Error ? err.message : err);
    sendJson(res, 400, { error: 'Não foi possível enviar sua mensagem.' });
  }
}

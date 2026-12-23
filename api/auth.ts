import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getAuthenticatedAdmin,
  signAdminSession,
  verifyCsrfForMutation,
  verifyEnvAdminCredentials,
} from './_lib/auth.js';
import { getAdminPassword } from './_lib/env.js';
import { getClientIp, readJsonBody, sendJson, setNoStore } from './_lib/http.js';
import { checkRateLimit } from './_lib/ratelimit.js';
import { formatZodError, loginSchema } from './_lib/schemas.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  setNoStore(res);

  if (method === 'GET') {
    const admin = await getAuthenticatedAdmin(req);
    const hasEnvPassword = Boolean(getAdminPassword());
    const hasEnvUsername = Boolean((process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL || '').trim());

    sendJson(res, 200, {
      authenticated: Boolean(admin),
      needsBootstrap: false,
      envManaged: hasEnvPassword,
      envHasUsername: hasEnvUsername,
      username: admin?.sub,
    });
    return;
  }

  if (method === 'POST') {
    try {
      const body = await readJsonBody(req, 16 * 1024);
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: formatZodError(parsed.error) });
        return;
      }

      if (parsed.data.action === 'logout') {
        if (!verifyCsrfForMutation(req)) {
          sendJson(res, 403, { error: 'Origem da requisição não autorizada.' });
          return;
        }
        res.setHeader('Set-Cookie', buildClearSessionCookieHeader(req));
        sendJson(res, 200, { ok: true });
        return;
      }

      // Rate-limit login attempts by client IP
      const ip = getClientIp(req);
      const rl = await checkRateLimit('login', ip);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSeconds));
        sendJson(res, 429, {
          error: `Muitas tentativas de login. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        });
        return;
      }

      const check = verifyEnvAdminCredentials(parsed.data.username, parsed.data.password);
      if (!check.configured) {
        sendJson(res, 503, {
          error: 'ADMIN_PASSWORD não foi configurada nas variáveis de ambiente do servidor.',
        });
        return;
      }

      if (!check.ok || !check.username) {
        sendJson(res, 401, { error: 'Senha ou usuário inválidos.' });
        return;
      }

      const jwt = await signAdminSession(check.username);
      res.setHeader('Set-Cookie', buildSessionCookieHeader(jwt, req));
      sendJson(res, 200, { ok: true, username: check.username });
    } catch (err) {
      console.error('[POST /api/auth] Erro:', err instanceof Error ? err.message : err);
      sendJson(res, 400, { error: 'Não foi possível processar a autenticação.' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Método não permitido.' });
}

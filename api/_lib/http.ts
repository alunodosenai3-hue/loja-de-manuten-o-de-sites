import type { IncomingMessage, ServerResponse } from 'node:http';

export function setNoStore(res: ServerResponse): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
}

export function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

export function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  setSecurityHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export async function readJsonBody(req: IncomingMessage, maxBytes = 1024 * 1024): Promise<unknown> {
  // If a runtime (like Vercel Node helper) already parsed req.body, reuse it.
  const maybeReq = req as IncomingMessage & { body?: unknown };
  if (maybeReq.body !== undefined) {
    if (typeof maybeReq.body === 'string') {
      if (Buffer.byteLength(maybeReq.body, 'utf8') > maxBytes) {
        throw new Error('Corpo da requisição excede o limite permitido.');
      }
      return maybeReq.body ? JSON.parse(maybeReq.body) : {};
    }
    if (Buffer.isBuffer(maybeReq.body)) {
      if (maybeReq.body.length > maxBytes) {
        throw new Error('Corpo da requisição excede o limite permitido.');
      }
      return JSON.parse(maybeReq.body.toString('utf8'));
    }
    return maybeReq.body;
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Corpo da requisição excede o limite permitido.'));
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (total === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('JSON inválido no corpo da requisição.'));
      }
    });

    req.on('error', () => {
      reject(new Error('Erro ao ler os dados da requisição.'));
    });
  });
}

export function getQueryParam(req: IncomingMessage, key: string): string {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  return parsed.searchParams.get(key) || '';
}

export function extractDynamicIdFromUrl(req: IncomingMessage, prefix: string): string {
  const maybeQuery = (req as IncomingMessage & { query?: Record<string, string | string[]> }).query;
  if (maybeQuery?.id) {
    return Array.isArray(maybeQuery.id) ? maybeQuery.id[0] || '' : maybeQuery.id;
  }
  const rawUrl = req.url || '/';
  const pathname = new URL(rawUrl, 'http://localhost').pathname;
  if (pathname.startsWith(prefix)) {
    const rest = pathname.slice(prefix.length).replace(/^\//, '').split('/')[0] || '';
    try {
      return decodeURIComponent(rest);
    } catch {
      return rest;
    }
  }
  return '';
}

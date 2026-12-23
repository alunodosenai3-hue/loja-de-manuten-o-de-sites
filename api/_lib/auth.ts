import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { SignJWT, jwtVerify } from 'jose';
import {
  getAdminPassword,
  getAdminUsername,
  getSessionSecret,
  isProductionCookieSecure,
} from './env.js';

export const SESSION_COOKIE_NAME = 'estudio_admin_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

export interface AdminSessionPayload {
  sub: string;
  role: 'admin';
}

export function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to reduce timing variance
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyEnvAdminCredentials(username: string, password: string): {
  ok: boolean;
  username?: string;
  configured: boolean;
} {
  const expectedPassword = getAdminPassword();
  if (!expectedPassword) {
    return { ok: false, configured: false };
  }
  const passwordMatch = safeStringEqual(password, expectedPassword);
  if (!passwordMatch) {
    return { ok: false, configured: true };
  }

  const configuredUser = (process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL || '').trim();
  if (configuredUser && username.trim()) {
    const userMatch = safeStringEqual(username.trim().toLowerCase(), configuredUser.toLowerCase());
    if (!userMatch) {
      return { ok: false, configured: true };
    }
    return { ok: true, username: configuredUser, configured: true };
  }

  return { ok: true, username: configuredUser || getAdminUsername(), configured: true };
}

export async function signAdminSession(username: string): Promise<string> {
  return new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(username)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSessionSecret());
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      algorithms: ['HS256'],
    });
    if (payload.role !== 'admin' || typeof payload.sub !== 'string' || !payload.sub) {
      return null;
    }
    return { sub: payload.sub, role: 'admin' };
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function buildSessionCookieHeader(token: string): string {
  const securePart = isProductionCookieSecure() ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  // On localhost dev, Chromium still supports Secure cookies; on Vercel HTTPS SameSite=None; Partitioned ensures iframe & direct access work.
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly${securePart}; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function buildClearSessionCookieHeader(): string {
  const securePart = isProductionCookieSecure() ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly${securePart}; Max-Age=0`;
}

export function extractSessionCookie(req: IncomingMessage): string {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || '';
}

export function verifyCsrfForMutation(req: IncomingMessage): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  // Allow custom header set by same-origin frontend fetch requests
  const xrw = req.headers['x-requested-with'];
  if (typeof xrw === 'string' && xrw.toLowerCase() === 'xmlhttprequest') {
    return true;
  }

  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') {
    // Vercel Blob client upload handshake hits our route from browser with Origin;
    // reject cross-site mutations lacking Origin + X-Requested-With.
    return false;
  }

  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost || req.headers.host;
  if (!hostHeader) return false;

  try {
    const parsedOrigin = new URL(origin);
    const allowedHosts = hostHeader
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    return allowedHosts.includes(parsedOrigin.host.toLowerCase());
  } catch {
    return false;
  }
}

export async function getAuthenticatedAdmin(req: IncomingMessage): Promise<AdminSessionPayload | null> {
  const token = extractSessionCookie(req);
  if (!token) return null;
  return verifyAdminSessionToken(token);
}

export async function requireAdmin(
  req: IncomingMessage,
  res: ServerResponse,
  options?: { skipCsrf?: boolean },
): Promise<AdminSessionPayload | null> {
  if (!options?.skipCsrf && !verifyCsrfForMutation(req)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Origem da requisição não autorizada.' }));
    return null;
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Sessão administrativa expirada ou inválida. Faça login novamente.' }));
    return null;
  }
  return admin;
}

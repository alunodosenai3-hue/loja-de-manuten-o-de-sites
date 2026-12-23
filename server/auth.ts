import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getAdminUserCount, getAdminUserByUsername } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

export interface AuthTokenPayload {
  sub: string;
  exp: number;
  iat: number;
}

export function isEnvAuthConfigured(): boolean {
  const pass = process.env.ADMIN_PASSWORD?.trim();
  return Boolean(pass && pass.length > 0);
}

export function isEnvUsernameConfigured(): boolean {
  const user = process.env.ADMIN_USERNAME?.trim() || process.env.ADMIN_EMAIL?.trim();
  return Boolean(user && user.length > 0);
}

export function needsInitialBootstrap(): boolean {
  if (isEnvAuthConfigured()) return false;
  return getAdminUserCount() === 0;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to keep timing consistent
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(usernameInput: string, passwordInput: string): { ok: boolean; username?: string } {
  const username = usernameInput.trim();
  if (!username || !passwordInput) return { ok: false };

  if (isEnvAuthConfigured()) {
    const envUser = process.env.ADMIN_USERNAME?.trim() || process.env.ADMIN_EMAIL?.trim() || 'admin';
    const envPass = process.env.ADMIN_PASSWORD!.trim();
    const userOk = safeStringEqual(username.toLowerCase(), envUser.toLowerCase());
    const passOk = safeStringEqual(passwordInput, envPass);
    return userOk && passOk ? { ok: true, username: envUser } : { ok: false };
  }

  const record = getAdminUserByUsername(username.toLowerCase());
  if (!record) return { ok: false };
  const passOk = verifyPasswordScrypt(passwordInput, record.password_hash);
  return passOk ? { ok: true, username: record.username } : { ok: false };
}

export function signSessionToken(username: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AuthTokenPayload = {
    sub: username,
    iat: now,
    exp: now + 60 * 60 * 12, // 12 hours
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!safeStringEqual(signature, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!parsed.sub || typeof parsed.exp !== 'number') return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export interface AuthenticatedRequest extends Request {
  adminUser?: string;
}

export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Autenticação necessária para acessar esta área.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }
  req.adminUser = payload.sub;
  next();
}

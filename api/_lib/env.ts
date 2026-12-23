import crypto from 'node:crypto';

let ephemeralSessionSecret: string | null = null;

export function isRedisConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return Boolean(url && token);
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || '';
}

export function getAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL || 'admin').trim();
}

export function getSessionSecret(): Uint8Array {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (!ephemeralSessionSecret) {
    ephemeralSessionSecret = crypto.randomBytes(32).toString('hex');
    if (process.env.VERCEL === '1') {
      console.warn(
        '[Estúdio Solar Digital] SESSION_SECRET não está definida ou é muito curta (mínimo 16 caracteres). Configure SESSION_SECRET nas variáveis de ambiente da Vercel para manter sessões entre instâncias.',
      );
    }
  }
  return new TextEncoder().encode(ephemeralSessionSecret);
}

export function isProductionCookieSecure(): boolean {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

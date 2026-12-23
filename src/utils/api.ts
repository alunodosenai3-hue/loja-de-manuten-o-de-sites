import { upload } from '@vercel/blob/client';
import { fileToDataUrl } from './storeHelpers';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const DEFAULT_HEADERS: Record<string, string> = {
  'X-Requested-With': 'XMLHttpRequest',
};

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  Object.entries(DEFAULT_HEADERS).forEach(([k, v]) => {
    if (!headers.has(k)) headers.set(k, v);
  });
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

function sanitizeUploadFilename(name: string, mimeType: string): string {
  const lower = (name || 'imagem').toLowerCase();
  const base = lower
    .replace(/\.[a-z0-9]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'imagem';

  let ext = 'jpg';
  if (mimeType === 'image/png' || lower.endsWith('.png')) ext = 'png';
  else if (mimeType === 'image/webp' || lower.endsWith('.webp')) ext = 'webp';

  return `loja/${Date.now()}-${base}.${ext}`;
}

export interface UploadImageResult {
  url: string;
}

export interface BlobDeleteBatchResult {
  deleted: string[];
  failed: Array<{ url: string; error: string }>;
}

/**
 * Direct browser upload to Vercel Blob (public store) via @vercel/blob/client.
 * Validates JPG/PNG/WebP up to 5 MB on the client (and strictly again on /api/blob).
 * If running in a local dev environment where BLOB_READ_WRITE_TOKEN is not yet configured
 * (HTTP 503), falls back to the local /api/admin/upload preview handler.
 */
export async function uploadImageAsset(file: File): Promise<UploadImageResult> {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
    throw new Error('Formato inválido. Envie apenas imagens JPG, PNG ou WebP.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('A imagem ultrapassa o tamanho máximo de 5 MB.');
  }

  const pathname = sanitizeUploadFilename(file.name, mime);

  try {
    const blob = await upload(pathname, file, {
      access: 'public',
      handleUploadUrl: '/api/blob',
      contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    return { url: blob.url };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    const blobNotConfigured =
      message.includes('BLOB_READ_WRITE_TOKEN') ||
      message.includes('Vercel Blob não configurado') ||
      message.includes('503');

    if (!blobNotConfigured) {
      throw err instanceof Error
        ? err
        : new Error('Não foi possível enviar a imagem para o armazenamento.');
    }

    // Local preview fallback when BLOB_READ_WRITE_TOKEN isn't set in AI Studio preview
    const dataBase64 = await fileToDataUrl(file);
    const res = await apiFetch('/api/admin/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name,
        mimeType: mime,
        dataBase64,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Não foi possível enviar a imagem.');
    }
    return { url: data.url };
  }
}

function isManagedBlobClientUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

export async function deleteBlobAssets(urls: string[]): Promise<BlobDeleteBatchResult> {
  const managed = [...new Set(urls.filter((u) => isManagedBlobClientUrl(u)))];
  if (managed.length === 0) {
    return { deleted: [], failed: [] };
  }
  try {
    const res = await apiFetch('/api/blob', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: managed }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<BlobDeleteBatchResult> & { error?: string };
    if (res.ok) {
      return { deleted: data.deleted || managed, failed: data.failed || [] };
    }
    return {
      deleted: data.deleted || [],
      failed: data.failed && data.failed.length > 0
        ? data.failed
        : managed.map((url) => ({ url, error: data.error || 'Falha ao excluir imagem.' })),
    };
  } catch {
    return {
      deleted: [],
      failed: managed.map((url) => ({ url, error: 'Falha de rede ao remover imagem no Vercel Blob.' })),
    };
  }
}

export async function deleteBlobAsset(url: string): Promise<void> {
  await deleteBlobAssets([url]);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

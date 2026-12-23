import { del } from '@vercel/blob';
import { isBlobConfigured } from './env.js';

export function isManagedBlobUrl(url: string | undefined | null): url is string {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.blob.vercel-storage.com')
    );
  } catch {
    return false;
  }
}

export async function deleteBlobIfManaged(url: string | undefined | null): Promise<void> {
  if (!isBlobConfigured() || !isManagedBlobUrl(url)) return;
  try {
    await del(url);
  } catch (err) {
    console.warn('[Blob] Não foi possível remover imagem antiga:', err instanceof Error ? err.message : err);
  }
}

export function collectImageUrls(obj: unknown): Set<string> {
  const urls = new Set<string>();
  const visit = (value: unknown) => {
    if (!value) return;
    if (typeof value === 'string') {
      if (isManagedBlobUrl(value)) urls.add(value.trim());
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value === 'object') {
      for (const entry of Object.values(value as Record<string, unknown>)) {
        visit(entry);
      }
    }
  };
  visit(obj);
  return urls;
}

export async function cleanupRemovedBlobs(previousState: unknown, nextState: unknown): Promise<void> {
  if (!isBlobConfigured()) return;
  const oldUrls = collectImageUrls(previousState);
  const nextUrls = collectImageUrls(nextState);
  const removed = [...oldUrls].filter((url) => !nextUrls.has(url));
  await Promise.all(removed.map((url) => deleteBlobIfManaged(url)));
}

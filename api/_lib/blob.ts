import { del, list } from '@vercel/blob';
import { isBlobConfigured } from './env.js';

export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface BlobEntry {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
}

export interface BlobDeleteResult {
  deleted: string[];
  failed: Array<{ url: string; error: string }>;
}

export interface OrphanScanResult {
  orphans: BlobEntry[];
  totalScanned: number;
  recentIgnoredCount: number;
  totalOrphanBytes: number;
}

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

export async function deleteBlobIfManaged(url: string | undefined | null): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!isBlobConfigured() || !isManagedBlobUrl(url)) {
    return { ok: true };
  }
  try {
    await del(url.trim());
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha ao remover arquivo no Vercel Blob.';
    console.warn('[Blob] Erro ao remover imagem:', message);
    return { ok: false, error: message };
  }
}

export async function deleteBlobsStrict(urls: Iterable<string>): Promise<BlobDeleteResult> {
  const uniqueUrls = [...new Set([...urls].filter((u) => isManagedBlobUrl(u)).map((u) => u.trim()))];
  if (!isBlobConfigured() || uniqueUrls.length === 0) {
    return { deleted: [], failed: [] };
  }

  const deleted: string[] = [];
  const failed: Array<{ url: string; error: string }> = [];

  for (const url of uniqueUrls) {
    const res = await deleteBlobIfManaged(url);
    if (res.ok) {
      deleted.push(url);
    } else {
      failed.push({ url, error: res.error || 'Erro desconhecido ao excluir arquivo.' });
    }
  }

  return { deleted, failed };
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

export async function cleanupRemovedBlobs(
  previousState: unknown,
  nextState: unknown,
): Promise<BlobDeleteResult> {
  if (!isBlobConfigured()) {
    return { deleted: [], failed: [] };
  }
  const oldUrls = collectImageUrls(previousState);
  const nextUrls = collectImageUrls(nextState);
  const removed = [...oldUrls].filter((url) => !nextUrls.has(url));
  return deleteBlobsStrict(removed);
}

/**
 * Lists ALL objects in the configured Vercel Blob store across every cursor page.
 */
export async function listAllBlobs(): Promise<BlobEntry[]> {
  if (!isBlobConfigured()) {
    return [];
  }
  const all: BlobEntry[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({
      cursor,
      limit: 1000,
    });
    for (const blob of page.blobs) {
      all.push({
        url: blob.url,
        pathname: blob.pathname,
        size: blob.size,
        uploadedAt: blob.uploadedAt instanceof Date
          ? blob.uploadedAt.toISOString()
          : String(blob.uploadedAt),
      });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return all;
}

/**
 * Scans all Vercel Blob files against Redis-referenced URLs.
 * Ignores files uploaded within the last 24 hours to prevent deleting in-flight uploads.
 */
export async function findOrphanBlobs(
  referencedUrls: Set<string>,
  nowMs = Date.now(),
  minAgeMs = ORPHAN_MIN_AGE_MS,
): Promise<OrphanScanResult> {
  const allBlobs = await listAllBlobs();
  const normalizedRefs = new Set([...referencedUrls].map((u) => u.trim()));

  const orphans: BlobEntry[] = [];
  let recentIgnoredCount = 0;
  let totalOrphanBytes = 0;

  for (const blob of allBlobs) {
    if (normalizedRefs.has(blob.url.trim())) {
      continue;
    }
    const uploadedMs = Date.parse(blob.uploadedAt);
    if (!Number.isFinite(uploadedMs) || nowMs - uploadedMs < minAgeMs) {
      recentIgnoredCount += 1;
      continue;
    }
    orphans.push(blob);
    totalOrphanBytes += blob.size;
  }

  orphans.sort((a, b) => Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt));

  return {
    orphans,
    totalScanned: allBlobs.length,
    recentIgnoredCount,
    totalOrphanBytes,
  };
}

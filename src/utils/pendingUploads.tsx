import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { deleteBlobAssets, uploadImageAsset } from './api';

export interface FlushResult<T> {
  resolved: T;
  uploadedUrls: string[];
  usedPreviewUrls: string[];
}

interface PendingUploadsContextValue {
  registerPendingFile: (file: File) => string;
  discardPendingUrl: (url: string) => void;
  isPendingUrl: (url: string) => boolean;
  flushPendingUploads: <T>(payload: T) => Promise<FlushResult<T>>;
  commitPendingUrls: (previewUrls: string[]) => void;
  rollbackUploadedUrls: (uploadedUrls: string[]) => Promise<string[]>;
}

const PendingUploadsContext = createContext<PendingUploadsContextValue | null>(null);

function collectBlobRefs(value: unknown, pending: Map<string, File>, found: Set<string>) {
  if (!value) return;
  if (typeof value === 'string') {
    if (value.startsWith('blob:') && pending.has(value)) {
      found.add(value);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectBlobRefs(item, pending, found);
    return;
  }
  if (typeof value === 'object') {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      collectBlobRefs(entry, pending, found);
    }
  }
}

function replaceBlobRefs<T>(value: T, replacements: Map<string, string>): T {
  if (!value) return value;
  if (typeof value === 'string') {
    return (replacements.get(value) ?? value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceBlobRefs(item, replacements)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = replaceBlobRefs(v, replacements);
    }
    return out as T;
  }
  return value;
}

export function PendingUploadsProvider({ children }: { children: ReactNode }) {
  const pendingRef = useRef<Map<string, File>>(new Map());

  useEffect(() => {
    const pendingMap = pendingRef.current;
    return () => {
      for (const previewUrl of pendingMap.keys()) {
        URL.revokeObjectURL(previewUrl);
      }
      pendingMap.clear();
    };
  }, []);

  const registerPendingFile = useCallback((file: File): string => {
    const previewUrl = URL.createObjectURL(file);
    pendingRef.current.set(previewUrl, file);
    return previewUrl;
  }, []);

  const discardPendingUrl = useCallback((url: string): void => {
    if (!url || !url.startsWith('blob:')) return;
    if (pendingRef.current.has(url)) {
      pendingRef.current.delete(url);
      URL.revokeObjectURL(url);
    }
  }, []);

  const isPendingUrl = useCallback((url: string): boolean => {
    return Boolean(url && url.startsWith('blob:') && pendingRef.current.has(url));
  }, []);

  const flushPendingUploads = useCallback(async <T,>(payload: T): Promise<FlushResult<T>> => {
    const found = new Set<string>();
    collectBlobRefs(payload, pendingRef.current, found);
    if (found.size === 0) {
      return { resolved: payload, uploadedUrls: [], usedPreviewUrls: [] };
    }

    const replacements = new Map<string, string>();
    const uploadedUrls: string[] = [];
    const usedPreviewUrls = [...found];

    try {
      for (const previewUrl of usedPreviewUrls) {
        const file = pendingRef.current.get(previewUrl);
        if (!file) continue;
        const result = await uploadImageAsset(file);
        replacements.set(previewUrl, result.url);
        uploadedUrls.push(result.url);
      }
    } catch (err) {
      // Roll back anything uploaded during this failed batch so no orphans remain
      if (uploadedUrls.length > 0) {
        await deleteBlobAssets(uploadedUrls);
      }
      throw err;
    }

    return {
      resolved: replaceBlobRefs(payload, replacements),
      uploadedUrls,
      usedPreviewUrls,
    };
  }, []);

  const commitPendingUrls = useCallback((previewUrls: string[]): void => {
    for (const previewUrl of previewUrls) {
      if (pendingRef.current.has(previewUrl)) {
        pendingRef.current.delete(previewUrl);
        URL.revokeObjectURL(previewUrl);
      }
    }
  }, []);

  const rollbackUploadedUrls = useCallback(async (uploadedUrls: string[]): Promise<string[]> => {
    if (uploadedUrls.length === 0) return [];
    const result = await deleteBlobAssets(uploadedUrls);
    return result.failed.map((f) => f.url);
  }, []);

  return (
    <PendingUploadsContext.Provider
      value={{
        registerPendingFile,
        discardPendingUrl,
        isPendingUrl,
        flushPendingUploads,
        commitPendingUrls,
        rollbackUploadedUrls,
      }}
    >
      {children}
    </PendingUploadsContext.Provider>
  );
}

export function usePendingUploads(): PendingUploadsContextValue {
  const ctx = useContext(PendingUploadsContext);
  if (!ctx) {
    throw new Error('usePendingUploads deve ser usado dentro de PendingUploadsProvider.');
  }
  return ctx;
}

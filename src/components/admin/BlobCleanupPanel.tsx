import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HardDrive,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, formatBytes } from '../../utils/api';

interface OrphanBlobItem {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
}

interface OrphanScanResponse {
  orphans: OrphanBlobItem[];
  totalScanned: number;
  recentIgnoredCount: number;
  totalOrphanBytes: number;
  error?: string;
}

interface CleanupResponse {
  ok?: boolean;
  deleted?: string[];
  failed?: Array<{ url: string; error: string }>;
  skipped?: string[];
  error?: string;
}

interface BlobCleanupPanelProps {
  onSessionExpired?: () => void;
}

export function BlobCleanupPanel({ onSessionExpired }: BlobCleanupPanelProps) {
  const [scanning, setScanning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [scanResult, setScanResult] = useState<OrphanScanResponse | null>(null);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [failedItems, setFailedItems] = useState<Array<{ url: string; error: string }>>([]);

  const handleScan = async () => {
    setScanning(true);
    setError('');
    setNotice('');
    setFailedItems([]);
    try {
      const res = await apiFetch('/api/blob?action=orphans', { cache: 'no-store' });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Partial<OrphanScanResponse>;
      if (!res.ok) {
        setError(data.error || 'Não foi possível verificar os arquivos no Vercel Blob.');
        setScanResult(null);
        setSelectedUrls(new Set());
        return;
      }
      const orphans = data.orphans || [];
      setScanResult({
        orphans,
        totalScanned: data.totalScanned ?? 0,
        recentIgnoredCount: data.recentIgnoredCount ?? 0,
        totalOrphanBytes: data.totalOrphanBytes ?? 0,
      });
      setSelectedUrls(new Set(orphans.map((o) => o.url)));
      if (orphans.length === 0) {
        setNotice('Nenhum arquivo sem uso (com mais de 24 horas) foi encontrado no Vercel Blob.');
      }
    } catch {
      setError('Falha de rede ao consultar o armazenamento Vercel Blob.');
    } finally {
      setScanning(false);
    }
  };

  const toggleSelect = (url: string) => {
    setSelectedUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!scanResult) return;
    if (selectedUrls.size === scanResult.orphans.length) {
      setSelectedUrls(new Set());
    } else {
      setSelectedUrls(new Set(scanResult.orphans.map((o) => o.url)));
    }
  };

  const handleConfirmDelete = async (overrideUrls?: string[]) => {
    const urls = overrideUrls ?? [...selectedUrls];
    if (urls.length === 0) return;

    setConfirmOpen(false);
    setDeleting(true);
    setError('');
    setNotice('');
    setFailedItems([]);

    try {
      const res = await apiFetch('/api/blob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cleanup', urls }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as CleanupResponse;
      const deletedSet = new Set(data.deleted || []);
      const failed = data.failed || [];

      if (deletedSet.size > 0 && scanResult) {
        const remaining = scanResult.orphans.filter((o) => !deletedSet.has(o.url));
        const remainingBytes = remaining.reduce((acc, o) => acc + o.size, 0);
        setScanResult({
          ...scanResult,
          orphans: remaining,
          totalScanned: Math.max(0, scanResult.totalScanned - deletedSet.size),
          totalOrphanBytes: remainingBytes,
        });
        setSelectedUrls((prev) => {
          const next = new Set(prev);
          for (const u of deletedSet) next.delete(u);
          return next;
        });
      }

      if (failed.length > 0) {
        setFailedItems(failed);
        setError(data.error || `Falha ao apagar ${failed.length} arquivo(s). Você pode tentar novamente.`);
      } else if (!res.ok) {
        setError(data.error || 'Não foi possível excluir os arquivos selecionados.');
      } else {
        const skippedCount = (data.skipped || []).length;
        setNotice(
          `${deletedSet.size} arquivo(s) removido(s) com sucesso do Vercel Blob.${
            skippedCount > 0
              ? ` ${skippedCount} item(ns) foi(ram) ignorado(s) por estar em uso ou ter menos de 24h.`
              : ''
          }`,
        );
      }
    } catch {
      setError('Falha de rede ao excluir arquivos no Vercel Blob. As referências foram mantidas para nova tentativa.');
    } finally {
      setDeleting(false);
    }
  };

  const selectedBytes = scanResult
    ? scanResult.orphans
        .filter((o) => selectedUrls.has(o.url))
        .reduce((acc, o) => acc + o.size, 0)
    : 0;

  return (
    <div className="bg-white rounded-xl border border-[#E8DFD1] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-[#0284C7] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-lg font-bold text-[#1F1C18]">
              Limpar arquivos sem uso (Vercel Blob)
            </h3>
          </div>
          <p className="text-sm text-[#4A433A] leading-relaxed">
            Compara todas as páginas do Vercel Blob com as URLs salvas no Upstash Redis. Arquivos enviados nas últimas <strong>24 horas</strong> são ignorados automaticamente para evitar apagar envios em andamento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleScan()}
          disabled={scanning || deleting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap shrink-0"
        >
          {scanning ? (
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{scanning ? 'Verificando...' : 'Limpar arquivos sem uso'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {failedItems.length > 0 && (
            <div className="space-y-2 pt-1">
              <ul className="text-xs space-y-1 list-disc pl-5 break-all">
                {failedItems.map((f) => (
                  <li key={f.url}>
                    <strong>{f.url}</strong> — {f.error}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete(failedItems.map((f) => f.url))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tentar apagar novamente</span>
              </button>
            </div>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {scanResult && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-3">
              <p className="text-[11px] text-[#6E6559]">Total verificados</p>
              <p className="font-display text-xl font-bold text-[#1F1C18] tabular-nums mt-0.5">
                {scanResult.totalScanned}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-3">
              <p className="text-[11px] text-[#6E6559]">Ignorados (&lt; 24h)</p>
              <p className="font-display text-xl font-bold text-[#D97706] tabular-nums mt-0.5">
                {scanResult.recentIgnoredCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-3">
              <p className="text-[11px] text-[#6E6559]">Sem referência</p>
              <p className="font-display text-xl font-bold text-red-700 tabular-nums mt-0.5">
                {scanResult.orphans.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-3">
              <p className="text-[11px] text-[#6E6559]">Espaço ocupado</p>
              <p className="font-display text-xl font-bold text-[#0284C7] tabular-nums mt-0.5">
                {formatBytes(scanResult.totalOrphanBytes)}
              </p>
            </div>
          </div>

          {scanResult.orphans.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F1C18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedUrls.size === scanResult.orphans.length}
                    onChange={toggleSelectAll}
                  />
                  <span>
                    Selecionar todos ({selectedUrls.size} de {scanResult.orphans.length} · {formatBytes(selectedBytes)})
                  </span>
                </label>

                <button
                  type="button"
                  disabled={selectedUrls.size === 0 || deleting}
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deleting ? 'Excluindo...' : `Excluir selecionados (${selectedUrls.size})`}</span>
                </button>
              </div>

              <ul className="divide-y divide-[#E8DFD1] rounded-xl border border-[#E8DFD1] max-h-96 overflow-y-auto bg-[#FFFCF7]">
                {scanResult.orphans.map((item) => {
                  const checked = selectedUrls.has(item.url);
                  const dateLabel = item.uploadedAt
                    ? new Date(item.uploadedAt).toLocaleString('pt-BR')
                    : 'Data desconhecida';

                  return (
                    <li key={item.url} className="p-3 flex items-center gap-3 hover:bg-white transition-colors">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(item.url)}
                        aria-label={`Selecionar ${item.pathname}`}
                      />
                      <img
                        src={item.url}
                        alt={item.pathname}
                        loading="lazy"
                        className="w-12 h-12 rounded-lg object-cover border border-[#E8DFD1] bg-[#F7F3EC] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1F1C18] truncate">{item.pathname}</p>
                        <p className="text-[11px] text-[#6E6559] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums mt-0.5">
                          <span>{formatBytes(item.size)}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>{dateLabel}</span>
                          </span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="blob-cleanup-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-red-700">
                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <h4 id="blob-cleanup-confirm-title" className="font-display text-lg font-bold text-[#1F1C18]">
                  Confirmar limpeza do Blob
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Fechar"
                className="p-1 rounded-lg hover:bg-[#F7F3EC] text-[#5A5248]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#4A433A] leading-relaxed">
              Você está prestes a apagar permanentemente <strong>{selectedUrls.size} arquivo(s)</strong> ({formatBytes(selectedBytes)}) que não possuem referência no Upstash Redis e têm mais de 24 horas. Essa ação não pode ser desfeita.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#F7F3EC] text-sm font-medium text-[#1F1C18]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
              >
                Apagar permanentemente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

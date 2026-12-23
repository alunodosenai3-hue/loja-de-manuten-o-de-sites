import { useRef, useState } from 'react';
import { AlertTriangle, Clock, Info, Monitor, Smartphone, Trash2, Upload, X } from 'lucide-react';
import { SafeImage } from '../SafeImage';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../../utils/api';
import { usePendingUploads } from '../../utils/pendingUploads';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  altText?: string;
  token?: string;
  helperText?: string;
  recommendedSize?: string;
  aspectPreviewClass?: string;
  onChange: (newUrl: string) => void;
}

export function ImageUploadField({
  label,
  value,
  altText,
  helperText,
  recommendedSize,
  aspectPreviewClass = 'aspect-[4/3]',
  onChange,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState('');
  const { registerPendingFile, discardPendingUrl, isPendingUrl } = usePendingUploads();

  const pendingUpload = isPendingUrl(value);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setError('');

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
      setError('Formato inválido. Envie uma imagem JPG, PNG ou WebP.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('A imagem ultrapassa o tamanho máximo de 5 MB.');
      return;
    }

    // Discard any previous unsaved pending preview; NEVER delete saved Blob URLs before Save succeeds.
    if (isPendingUrl(value)) {
      discardPendingUrl(value);
    }

    const previewUrl = registerPendingFile(file);
    onChange(previewUrl);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-[#1F1C18]">{label}</label>
      {helperText && <p className="text-xs text-[#6E6559]">{helperText}</p>}

      <div className="flex flex-col sm:flex-row items-start gap-4">
        <div
          className={`w-full sm:w-44 shrink-0 rounded-xl overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC] ${aspectPreviewClass}`}
        >
          <SafeImage
            src={value}
            alt={altText || label}
            fallbackTitle="Sem imagem"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 space-y-2.5 w-full">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {value ? 'Substituir imagem' : 'Selecionar imagem'}
              </span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  if (isPendingUrl(value)) {
                    discardPendingUrl(value);
                  }
                  onChange('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-xs font-medium text-[#4A433A] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remover</span>
              </button>
            )}
          </div>

          {pendingUpload && (
            <div className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/50 bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>
                Imagem pronta para envio. Ela só será enviada ao armazenamento quando você clicar em <strong>Salvar</strong> (e a imagem antiga só será apagada após salvar com sucesso).
              </span>
            </div>
          )}

          {recommendedSize && (
            <div className="flex items-start gap-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2 text-xs text-[#0C4A6E]">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Tamanho ideal:</strong> {recommendedSize}
              </span>
            </div>
          )}

          <p className="text-xs text-[#6E6559]">
            Formatos aceitos: JPG, PNG ou WebP (máximo 5 MB).
          </p>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface ResponsiveImageUploadFieldProps {
  label: string;
  helperText?: string;
  desktopValue: string;
  mobileValue?: string;
  altText?: string;
  token?: string;
  desktopRecommendedSize: string;
  mobileRecommendedSize: string;
  desktopAspectClass?: string;
  mobileAspectClass?: string;
  onChangeDesktop: (newUrl: string) => void;
  onChangeMobile: (newUrl: string) => void;
}

export function ResponsiveImageUploadField({
  label,
  helperText,
  desktopValue,
  mobileValue = '',
  altText,
  token,
  desktopRecommendedSize,
  mobileRecommendedSize,
  desktopAspectClass = 'aspect-[4/3]',
  mobileAspectClass = 'aspect-[4/3]',
  onChangeDesktop,
  onChangeMobile,
}: ResponsiveImageUploadFieldProps) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-[#1F1C18]">{label}</p>
        {helperText && <p className="text-xs text-[#6E6559] mt-0.5">{helperText}</p>}
      </div>

      <div className="space-y-3">
        <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0369A1]">
            <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Versão Desktop (Computador / Tablet)</span>
          </div>
          <ImageUploadField
            label="Imagem para desktop"
            value={desktopValue}
            altText={altText}
            token={token}
            recommendedSize={desktopRecommendedSize}
            aspectPreviewClass={desktopAspectClass}
            onChange={onChangeDesktop}
          />
        </div>

        <div className="rounded-xl border border-[#E8DFD1] bg-[#FFFCF7] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#D97706]">
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Versão Celular (Opcional)</span>
          </div>
          <ImageUploadField
            label="Imagem para celular"
            helperText="Se não enviar uma imagem própria para celular, o site exibirá automaticamente a imagem de desktop."
            value={mobileValue}
            altText={altText}
            token={token}
            recommendedSize={mobileRecommendedSize}
            aspectPreviewClass={mobileAspectClass}
            onChange={onChangeMobile}
          />
        </div>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirmar exclusão',
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="bg-white rounded-2xl border border-[#E8DFD1] max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-red-700">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h3 id="confirm-modal-title" className="font-display text-lg font-bold text-[#1F1C18]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="p-1 rounded-lg hover:bg-[#F7F3EC] text-[#5A5248]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#4A433A] leading-relaxed">{message}</p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#F7F3EC] text-sm font-medium text-[#1F1C18]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

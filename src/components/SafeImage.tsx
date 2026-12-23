import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface SafeImageProps {
  src: string;
  mobileSrc?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  mobileSrc,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const desktopSrc = src || mobileSrc || '';
  const hasDistinctMobile = Boolean(src && mobileSrc && mobileSrc !== src);

  useEffect(() => {
    setFailed(false);
  }, [src, mobileSrc]);

  if (!desktopSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FFFBEB] via-[#F7F3EC] to-[#E0F2FE] text-[#4A433A] p-4 text-center ${className}`}
        role="img"
        aria-label={alt || fallbackTitle || 'Espaço reservado para imagem'}
      >
        <ImageIcon className="w-8 h-8 text-[#D97706] mb-2 opacity-80" aria-hidden="true" />
        <span className="text-xs font-medium text-[#5A5248] max-w-[20ch] leading-snug">
          {fallbackTitle || alt || 'Imagem editável no painel'}
        </span>
      </div>
    );
  }

  if (hasDistinctMobile) {
    return (
      <picture className="contents">
        <source media="(max-width: 767px)" srcSet={mobileSrc} />
        <img
          src={desktopSrc}
          alt={alt || fallbackTitle || 'Imagem da loja'}
          className={className}
          loading={loading}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </picture>
    );
  }

  return (
    <img
      src={desktopSrc}
      alt={alt || fallbackTitle || 'Imagem da loja'}
      className={className}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

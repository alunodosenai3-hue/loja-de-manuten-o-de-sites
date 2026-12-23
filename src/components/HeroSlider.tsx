import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { HeroBanner, HeroSliderSettings } from '../types/store';
import { SafeImage } from './SafeImage';
import { isSafeHref } from '../utils/storeHelpers';

interface HeroSliderProps {
  banners: HeroBanner[];
  settings: HeroSliderSettings;
  onNavigate: (path: string) => void;
}

export function HeroSlider({ banners, settings, onNavigate }: HeroSliderProps) {
  const activeBanners = [...banners]
    .filter((b) => b.active && (b.imageUrl || b.mobileImageUrl))
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 3);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (index >= activeBanners.length) {
      setIndex(0);
    }
  }, [activeBanners.length, index]);

  // Right-to-left sliding progression (advancing index moves track left, bringing next slide from right to left)
  useEffect(() => {
    if (activeBanners.length <= 1 || !settings.autoplay || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeBanners.length);
    }, settings.intervalMs || 5500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length, settings.autoplay, settings.intervalMs, paused]);

  if (activeBanners.length === 0) {
    return (
      <section aria-label="Banner principal" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-[#F7F3EC] p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#1F1C18]">
            Área reservada para o Banner Principal (Banner 1)
          </p>
          <p className="text-sm text-[#5A5248] mt-1">
            Envie a imagem do Banner 1 no painel administrativo para exibi-lo aqui.
          </p>
        </div>
      </section>
    );
  }

  const getBannerLinkProps = (url: string, openInNewTab?: boolean) => {
    const isExternal = url.startsWith('http://') || url.startsWith('https://');
    const newTab = Boolean(openInNewTab || isExternal);
    return {
      href: url,
      target: newTab ? '_blank' : undefined,
      rel: newTab ? 'noopener noreferrer' : undefined,
      onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!newTab && !isExternal) {
          e.preventDefault();
          onNavigate(url);
        }
      },
    };
  };

  return (
    <section aria-label="Banners principais" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7">
      <div
        className="relative overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#F7F3EC] shadow-sm"
        onKeyDown={(e) => {
          if (activeBanners.length <= 1) return;
          if (e.key === 'ArrowRight') {
            setIndex((prev) => (prev + 1) % activeBanners.length);
          } else if (e.key === 'ArrowLeft') {
            setIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
          }
        }}
        tabIndex={0}
      >
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {activeBanners.map((banner, idx) => {
            const hasTextOverlay = Boolean(banner.title?.trim() || banner.description?.trim());
            const trimmedUrl = banner.targetUrl?.trim() || '';
            const hasSafeLink = Boolean(trimmedUrl && isSafeHref(trimmedUrl));
            const hasButton = Boolean(banner.buttonText?.trim() && hasSafeLink);
            const linkProps = hasSafeLink ? getBannerLinkProps(trimmedUrl, banner.openInNewTab) : null;

            return (
              <div
                key={banner.id}
                className="w-full shrink-0 relative aspect-[16/9] sm:aspect-[16/7] lg:aspect-[16/6.5] bg-[#F7F3EC]"
              >
                <SafeImage
                  src={banner.imageUrl}
                  mobileSrc={banner.mobileImageUrl}
                  alt={banner.altText || banner.slotLabel || `Banner ${idx + 1}`}
                  className="w-full h-full object-cover"
                  fallbackTitle={banner.slotLabel}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                />

                {/* Full-banner clickable overlay link so the entire image opens the configured page or ad */}
                {linkProps && (
                  <a
                    {...linkProps}
                    aria-label={banner.altText || banner.title || banner.slotLabel || `Abrir ${banner.slotLabel}`}
                    className="absolute inset-0 z-10 cursor-pointer"
                  />
                )}

                {/* Only render overlay text/scrim if title or description is configured */}
                {hasTextOverlay && (
                  <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end">
                    <div className="p-5 sm:p-8 lg:p-12 max-w-2xl text-white">
                      {banner.title && (
                        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-balance">
                          {banner.title}
                        </h1>
                      )}
                      {banner.description && (
                        <p className="mt-2 text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
                          {banner.description}
                        </p>
                      )}
                      {hasButton && linkProps && (
                        <div className="mt-4">
                          <a
                            {...linkProps}
                            className="pointer-events-auto inline-flex items-center px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm transition-colors shadow-sm"
                          >
                            {banner.buttonText}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!hasTextOverlay && hasButton && linkProps && (
                  <div className="pointer-events-none absolute bottom-5 left-5 sm:bottom-8 sm:left-8 z-20">
                    <a
                      {...linkProps}
                      className="pointer-events-auto inline-flex items-center px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm transition-colors shadow-md"
                    >
                      {banner.buttonText}
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Navigation controls when > 1 banner */}
        {activeBanners.length > 1 && (
          <>
            {settings.showArrows && (
              <>
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)}
                  aria-label="Banner anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#1F1C18] flex items-center justify-center shadow-md transition-transform active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev + 1) % activeBanners.length)}
                  aria-label="Próximo banner"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#1F1C18] flex items-center justify-center shadow-md transition-transform active:scale-95"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5 z-30 flex items-center gap-2 bg-black/45 backdrop-blur-sm px-3 py-1.5 rounded-full">
              {settings.showDots && (
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Selecionar banner">
                  {activeBanners.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={`Exibir ${b.slotLabel || `banner ${i + 1}`}`}
                      onClick={() => setIndex(i)}
                      className={`h-2 rounded-full transition-all ${
                        i === index ? 'w-6 bg-[#FBBF24]' : 'w-2 bg-white/60 hover:bg-white'
                      }`}
                    />
                  ))}
                </div>
              )}

              {settings.showPauseButton && settings.autoplay && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Retomar rotação dos banners' : 'Pausar rotação dos banners'}
                  className="ml-1 text-white hover:text-[#FBBF24] transition-colors p-0.5"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

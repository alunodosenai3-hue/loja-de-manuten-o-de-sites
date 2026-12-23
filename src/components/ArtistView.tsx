import { ArrowRight } from 'lucide-react';
import type { StoreData } from '../types/store';
import { SafeImage } from './SafeImage';
import { getSiteTexts } from '../utils/siteTexts';

interface ArtistViewProps {
  store: StoreData;
  onNavigate: (path: string) => void;
}

export function ArtistView({ store, onNavigate }: ArtistViewProps) {
  const { artist } = store;
  const texts = getSiteTexts(store);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC]">
            <SafeImage
              src={artist.photoUrl}
              mobileSrc={artist.photoMobileUrl}
              alt={artist.photoAlt || artist.title || 'Foto da equipe ou do estúdio digital'}
              fallbackTitle="Foto da equipe ou estúdio digital"
              className="w-full h-full object-cover"
              loading="eager"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {artist.subtitle && (
            <p className="text-sm font-semibold text-[#0284C7]">{artist.subtitle}</p>
          )}
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1C18] text-balance">
            {artist.title || 'Sobre Nós'}
          </h1>
          {artist.isDemo && (
            <p className="text-xs text-[#6E6559] bg-[#FFFBEB] border border-[#F59E0B]/40 rounded-lg px-3.5 py-2">
              Texto de orientação: preencha os dados reais do profissional ou da empresa em Administração &gt; Sobre Nós.
            </p>
          )}
          {artist.biography && (
            <div className="text-base text-[#4A433A] leading-relaxed whitespace-pre-line pt-1">
              {artist.biography}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {artist.history && (
          <section className="bg-white rounded-2xl border border-[#E8DFD1] p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#1F1C18]">{texts.aboutHistoryTitle}</h2>
            <p className="text-sm sm:text-base text-[#4A433A] leading-relaxed whitespace-pre-line">
              {artist.history}
            </p>
          </section>
        )}

        {artist.creativeProcess && (
          <section className="bg-white rounded-2xl border border-[#E8DFD1] p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#1F1C18]">{texts.aboutProcessTitle}</h2>
            <p className="text-sm sm:text-base text-[#4A433A] leading-relaxed whitespace-pre-line">
              {artist.creativeProcess}
            </p>
          </section>
        )}
      </div>

      {artist.additionalText && (
        <section className="bg-[#F7F3EC] rounded-2xl border border-[#E8DFD1] p-6 sm:p-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#1F1C18]">{texts.aboutAdditionalTitle}</h2>
          <p className="text-sm sm:text-base text-[#4A433A] leading-relaxed whitespace-pre-line">
            {artist.additionalText}
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <a
          href="/contatos"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/contatos');
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition-colors"
        >
          <span>{texts.aboutPrimaryButtonText}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#F7F3EC] text-[#1F1C18] font-semibold text-sm transition-colors"
        >
          <span>{texts.aboutSecondaryButtonText}</span>
        </a>
      </div>
    </div>
  );
}

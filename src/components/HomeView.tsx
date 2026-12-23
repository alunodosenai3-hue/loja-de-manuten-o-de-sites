import { ArrowRight, Calendar, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Product, StoreData } from '../types/store';
import { HeroSlider } from './HeroSlider';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';
import { buildWhatsappUrl, isSafeHref } from '../utils/storeHelpers';
import { getSiteTexts } from '../utils/siteTexts';

interface HomeViewProps {
  store: StoreData;
  onNavigate: (path: string) => void;
  onUnconfiguredAction: (product: Product) => void;
}

export function HomeView({ store, onNavigate, onUnconfiguredAction }: HomeViewProps) {
  const homeCategories = [...store.categories]
    .filter((c) => c.active && c.showOnHome)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const activeSecondaryBanners = [...store.secondaryBanners]
    .filter((b) => b.active && (b.imageUrl || b.mobileImageUrl))
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 4);

  const publishedPosts = store.blogPosts
    .filter((p) => p.status === 'published')
    .slice(0, store.settings.homeBlogPostsCount || 2);

  const whatsappUrl = buildWhatsappUrl(store.contact.whatsappNumber, store.contact.whatsappMessage);
  const texts = getSiteTexts(store);

  return (
    <div className="space-y-16">
      {/* 1. Banner Principal / Slider */}
      <HeroSlider
        banners={store.heroBanners}
        settings={store.heroSlider}
        onNavigate={onNavigate}
      />

      {/* 2. Vitrines de Produtos por Categoria (3 produtos iniciais por categoria + Ver mais produtos) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {homeCategories.map((category) => {
          const catProducts = store.products
            .filter((p) => p.active && p.categoryId === category.id)
            .sort((a, b) => a.displayOrder - b.displayOrder);
          const homeSlice = catProducts.slice(0, 3);

          return (
            <section key={category.id} aria-labelledby={`cat-heading-${category.id}`}>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E8DFD1]">
                <div>
                  <h2
                    id={`cat-heading-${category.id}`}
                    className="font-display text-2xl sm:text-3xl font-bold text-[#1F1C18] text-balance"
                  >
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="mt-1.5 text-sm sm:text-base text-[#5A5248] max-w-2xl">
                      {category.description}
                    </p>
                  )}
                </div>

                <a
                  href={`/categoria/${category.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/categoria/${category.slug}`);
                  }}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0"
                >
                  <span>{category.viewMoreButtonText || 'Ver mais produtos'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>

              {homeSlice.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-[#E8DFD1] bg-[#F7F3EC]/70 p-8 text-center text-sm text-[#5A5248]">
                  Nenhum produto ativo cadastrado nesta categoria ainda.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {homeSlice.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categoryName={category.name}
                      contact={store.contact}
                      settings={store.settings}
                      siteTexts={texts}
                      onOpenProduct={(slug) => onNavigate(`/produto/${slug}`)}
                      onUnconfiguredAction={onUnconfiguredAction}
                    />
                  ))}
                </div>
              )}

              <div className="mt-7 flex justify-center sm:justify-start">
                <a
                  href={`/categoria/${category.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/categoria/${category.slug}`);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#E8DFD1] bg-white hover:bg-[#FFFBEB] hover:border-[#F59E0B] text-sm font-semibold text-[#1F1C18] transition-colors"
                >
                  <span>{category.viewMoreButtonText || 'Ver mais produtos'}</span>
                  <ArrowRight className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                </a>
              </div>
            </section>
          );
        })}
      </div>

      {/* 3. Quatro Banners Promocionais Secundários (4:3) */}
      {activeSecondaryBanners.length > 0 && (
        <section
          aria-label="Destaques promocionais"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {activeSecondaryBanners.map((banner) => {
              const trimmedUrl = banner.targetUrl?.trim() || '';
              const hasTarget = Boolean(trimmedUrl && isSafeHref(trimmedUrl));
              const isExternal = trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://');
              const openNewTab = Boolean(banner.openInNewTab || isExternal);
              return (
                <div
                  key={banner.id}
                  className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC] shadow-sm transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {hasTarget ? (
                    <a
                      href={trimmedUrl}
                      target={openNewTab ? '_blank' : undefined}
                      rel={openNewTab ? 'noopener noreferrer' : undefined}
                      onClick={(e) => {
                        if (!openNewTab && !isExternal) {
                          e.preventDefault();
                          onNavigate(trimmedUrl);
                        }
                      }}
                      aria-label={banner.altText || banner.slotLabel}
                      className="block w-full h-full cursor-pointer"
                    >
                      <SafeImage
                        src={banner.imageUrl}
                        mobileSrc={banner.mobileImageUrl}
                        alt={banner.altText || banner.slotLabel}
                        fallbackTitle={banner.slotLabel}
                        className="w-full h-full object-cover"
                      />
                    </a>
                  ) : (
                    <SafeImage
                      src={banner.imageUrl}
                      mobileSrc={banner.mobileImageUrl}
                      alt={banner.altText || banner.slotLabel}
                      fallbackTitle={banner.slotLabel}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Seção de Blog */}
      <section aria-labelledby="home-blog-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E8DFD1]">
          <div>
            <h2 id="home-blog-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#1F1C18]">
              {texts.homeBlogTitle}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#5A5248]">
              {texts.homeBlogSubtitle}
            </p>
          </div>
          <a
            href="/blog"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/blog');
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0"
          >
            <span>{texts.homeBlogViewAllButton}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        {publishedPosts.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#E8DFD1] bg-[#F7F3EC]/70 p-8 text-center text-sm text-[#5A5248]">
            Nenhum artigo publicado ainda. Publique novos textos em Administração &gt; Blog.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {publishedPosts.map((post) => {
              const hasCustomHomeImage = Boolean(post.homeImageUrl || post.homeMobileImageUrl);
              const homeSrc = post.homeImageUrl || (hasCustomHomeImage ? '' : post.coverImageUrl);
              const homeMobileSrc = hasCustomHomeImage
                ? post.homeMobileImageUrl || ''
                : post.coverMobileImageUrl || '';
              return (
              <article
                key={post.id}
                className="flex flex-col sm:flex-row sm:items-center bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden hover:shadow-md transition-shadow"
              >
                <a
                  href={`/blog/${post.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/blog/${post.slug}`);
                  }}
                  className="block w-full sm:w-56 md:w-64 shrink-0 aspect-[4/3] bg-[#F7F3EC] overflow-hidden"
                >
                  <SafeImage
                    src={homeSrc}
                    mobileSrc={homeMobileSrc}
                    alt={post.coverImageAlt || post.title}
                    fallbackTitle={post.title}
                    className="w-full h-full object-cover"
                  />
                </a>
                <div className="p-5 flex flex-col justify-between flex-1">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#6E6559] mb-1.5">
                      {post.publishedAt && (
                        <>
                          <Calendar className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                          <span>{post.publishedAt}</span>
                        </>
                      )}
                      {post.isDemo && (
                        <span>
                          {post.publishedAt ? '· ' : ''}Modelo demonstrativo
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1F1C18] leading-snug">
                      <a
                        href={`/blog/${post.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/blog/${post.slug}`);
                        }}
                        className="hover:text-[#0284C7] transition-colors"
                      >
                        {post.title}
                      </a>
                    </h3>
                    {post.summary && (
                      <p className="mt-2 text-sm text-[#5A5248] line-clamp-3 leading-relaxed">
                        {post.summary}
                      </p>
                    )}
                  </div>
                  <div className="mt-4">
                    <a
                      href={`/blog/${post.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/blog/${post.slug}`);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] hover:underline"
                    >
                      <span>{texts.homeBlogReadMoreLink}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Seção Sobre Nós */}
      {store.artist.showOnHome && (
        <section aria-labelledby="home-artist-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E8DFD1] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-[#F7F3EC]">
              <SafeImage
                src={store.artist.photoUrl}
                mobileSrc={store.artist.photoMobileUrl}
                alt={store.artist.photoAlt || store.artist.title}
                fallbackTitle="Foto da equipe ou estúdio digital"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
              {store.artist.subtitle && (
                <p className="text-xs font-semibold text-[#0284C7] mb-2">
                  {store.artist.subtitle}
                </p>
              )}
              <h2 id="home-artist-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#1F1C18] text-balance">
                {store.artist.title || 'Sobre Nós'}
              </h2>
              {store.artist.biography && (
                <p className="mt-4 text-base text-[#4A433A] leading-relaxed">
                  {store.artist.biography}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/sobre"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/sobre');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1C18] font-semibold text-sm transition-colors"
                >
                  <span>{texts.homeAboutButtonText}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. Área de Contato */}
      <section aria-labelledby="home-contact-heading" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E8DFD1] bg-gradient-to-br from-[#FFFBEB] via-[#FFFCF7] to-[#F0F9FF] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <h2 id="home-contact-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#1F1C18]">
              {texts.homeContactTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#4A433A]">
              {texts.homeContactSubtitle}
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#4A433A]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                <span>{store.contact.address || 'Endereço a preencher no painel'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                <span>{store.contact.phone || 'Telefone a preencher no painel'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                <span className="break-all">{store.contact.email || 'E-mail a preencher no painel'}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>{store.contact.whatsappButtonText || 'Conversar pelo WhatsApp'}</span>
              </a>
            )}
            <a
              href="/contatos"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contatos');
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white border border-[#E8DFD1] hover:border-[#F59E0B] text-[#1F1C18] font-semibold text-sm transition-colors"
            >
              <span>{texts.homeContactButtonText}</span>
              <ArrowRight className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

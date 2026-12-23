import { useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Check, Share2 } from 'lucide-react';
import type { StoreData } from '../types/store';
import { SafeImage } from './SafeImage';
import { getSiteTexts } from '../utils/siteTexts';

interface BlogViewProps {
  store: StoreData;
  postSlug?: string;
  onNavigate: (path: string) => void;
}

export function BlogView({ store, postSlug, onNavigate }: BlogViewProps) {
  const [copied, setCopied] = useState(false);
  const publishedPosts = store.blogPosts.filter((p) => p.status === 'published');
  const texts = getSiteTexts(store);

  if (postSlug) {
    const post = publishedPosts.find((p) => p.slug === postSlug);
    if (!post) {
      return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#1F1C18]">Artigo não encontrado</h1>
          <p className="text-sm text-[#5A5248]">
            Este artigo pode ter sido despublicado ou removido pelo administrador.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/blog')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] text-white font-semibold text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para o Blog</span>
          </button>
        </div>
      );
    }

    const paragraphs = post.content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const handleShare = async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } catch {
        // Ignore clipboard errors
      }
    };

    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex items-center justify-between gap-4">
          <a
            href="/blog"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/blog');
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{texts.blogBackButtonText}</span>
          </a>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD1] bg-white text-xs font-semibold text-[#1F1C18] hover:bg-[#F7F3EC]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Share2 className="w-3.5 h-3.5 text-[#0284C7]" />}
            <span>{copied ? 'Link copiado' : texts.blogShareButtonText}</span>
          </button>
        </div>

        <header className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-[#6E6559]">
            {post.publishedAt && (
              <>
                <Calendar className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                <span>{post.publishedAt}</span>
              </>
            )}
            {post.isDemo && (
              <span>{post.publishedAt ? '· ' : ''}Artigo modelo editável no painel</span>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1C18] leading-tight text-balance">
            {post.title}
          </h1>
          {post.summary && (
            <p className="text-lg text-[#4A433A] leading-relaxed">
              {post.summary}
            </p>
          )}
        </header>

        {(post.coverImageUrl || post.coverMobileImageUrl) && (
          <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-[#E8DFD1] bg-[#F7F3EC]">
            <SafeImage
              src={post.coverImageUrl}
              mobileSrc={post.coverMobileImageUrl}
              alt={post.coverImageAlt || post.title}
              fallbackTitle={post.title}
              className="w-full h-full object-cover"
              loading="eager"
            />
          </div>
        )}

        <div className="bg-white rounded-2xl border border-[#E8DFD1] p-6 sm:p-10 space-y-5 text-base text-[#1F1C18] leading-relaxed">
          {paragraphs.length > 0 ? (
            paragraphs.map((para, i) => (
              <p key={i} className="whitespace-pre-line">
                {para}
              </p>
            ))
          ) : (
            <p className="text-[#6E6559]">Nenhum conteúdo adicional informado para este artigo.</p>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="pb-6 border-b border-[#E8DFD1]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1C18]">
          {texts.blogPageTitle}
        </h1>
        <p className="mt-2 text-base text-[#5A5248] max-w-2xl">
          {texts.blogPageSubtitle}
        </p>
      </div>

      {publishedPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-[#F7F3EC]/70 p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#1F1C18]">
            Nenhum artigo publicado no momento
          </p>
          <p className="text-sm text-[#5A5248]">
            Acesse Administração &gt; Blog para escrever e publicar artigos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedPosts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden hover:shadow-md transition-shadow"
            >
              <a
                href={`/blog/${post.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/blog/${post.slug}`);
                }}
                className="block aspect-[4/3] bg-[#F7F3EC] overflow-hidden"
              >
                <SafeImage
                  src={post.coverImageUrl}
                  mobileSrc={post.coverMobileImageUrl}
                  alt={post.coverImageAlt || post.title}
                  fallbackTitle={post.title}
                  className="w-full h-full object-cover"
                />
              </a>
              <div className="p-5 flex flex-col flex-1 justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6E6559] mb-1.5">
                    {post.publishedAt && (
                      <>
                        <Calendar className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                        <span>{post.publishedAt}</span>
                      </>
                    )}
                    {post.isDemo && <span>{post.publishedAt ? '· ' : ''}Modelo demonstrativo</span>}
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#1F1C18] leading-snug">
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
                  </h2>
                  {post.summary && (
                    <p className="mt-2 text-sm text-[#5A5248] leading-relaxed line-clamp-3">
                      {post.summary}
                    </p>
                  )}
                </div>
                <div className="mt-4 pt-3 border-t border-[#E8DFD1]/70">
                  <a
                    href={`/blog/${post.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/blog/${post.slug}`);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] hover:underline"
                  >
                    <span>{texts.blogCardButtonText}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

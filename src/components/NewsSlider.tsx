import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { NewsArticle } from '@/data/mockNews';
import { cleanTitle } from '@/lib/decodeHtml';
import { getResponsiveImageProps } from '@/lib/imageProxy';
import { getArticlePath } from '@/hooks/useArticles';
import { useDataSaving } from '@/contexts/DataSavingContext';

interface NewsSliderProps {
  articles: NewsArticle[];
  isArabic?: boolean;
}

export default function NewsSlider({ articles, isArabic = true }: NewsSliderProps) {
  const [current, setCurrent] = useState(0);
  const [imgFailed, setImgFailed] = useState<Record<number, boolean>>({});
  const { isLowData } = useDataSaving();
  const slidesToShow = articles.filter((a) => !!a.image).slice(0, 8);

  const next = useCallback(() => {
    setCurrent((prev) => (prev + 1) % slidesToShow.length);
  }, [slidesToShow.length]);

  const prev = useCallback(() => {
    setCurrent((prev) => (prev - 1 + slidesToShow.length) % slidesToShow.length);
  }, [slidesToShow.length]);

  useEffect(() => {
    if (slidesToShow.length <= 1) return;
    const timer = setInterval(next, isLowData ? 8000 : 5000);
    return () => clearInterval(timer);
  }, [isLowData, next, slidesToShow.length]);

  if (slidesToShow.length === 0) return null;

  const article = slidesToShow[current];
  const image = getResponsiveImageProps(article.image || null, {
    widths: isLowData ? [480, 720, 960] : [640, 960, 1280],
    quality: isLowData ? 50 : 68,
    sizes: '100vw',
  });
  const hasImage = !!image.src && !imgFailed[current];

  return (
    <div className="relative w-full rounded-xl overflow-hidden bg-card border border-border shadow-sm">
      <Link to={getArticlePath(article as any)} className="block relative">
        {hasImage ? (
          <div className="relative w-full" style={{ maxHeight: '420px' }}>
            <img
              src={image.src!}
              srcSet={image.srcSet}
              sizes={image.sizes}
              alt={cleanTitle(article.title)}
              className="w-full h-auto max-h-[420px] object-cover bg-muted"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((p) => ({ ...p, [current]: true }))}
            />
          </div>
        ) : (
          <div className="w-full h-48 bg-gradient-to-br from-primary/20 to-muted flex items-center justify-center">
            <span className="text-4xl opacity-30">📰</span>
          </div>
        )}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 pt-12">
          <h3 className={`text-lg md:text-xl font-bold text-white leading-snug line-clamp-2 ${isArabic ? 'font-arabic' : 'font-english'}`}>
            {cleanTitle(article.title)}
          </h3>
          <p className={`text-xs text-white/70 mt-1 ${isArabic ? 'font-arabic' : 'font-english'}`}>
            {article.source}
          </p>
        </div>
      </Link>

      {slidesToShow.length > 1 && (
        <>
          <button
            onClick={(e) => { e.preventDefault(); prev(); }}
            className="absolute top-1/2 left-2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-1.5 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={(e) => { e.preventDefault(); next(); }}
            className="absolute top-1/2 right-2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-1.5 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {slidesToShow.length > 1 && (
        <div className="absolute bottom-1 inset-x-0 flex justify-center gap-1.5 pb-1">
          {slidesToShow.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`w-2 h-2 rounded-full transition-colors ${i === current ? 'bg-primary' : 'bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

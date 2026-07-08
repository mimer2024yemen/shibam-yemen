import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { NewsArticle } from '@/data/mockNews';
import { cleanTitle } from '@/lib/decodeHtml';
import { getResponsiveImageProps } from '@/lib/imageProxy';
import { getArticlePath } from '@/hooks/useArticles';
import { useDataSaving } from '@/contexts/DataSavingContext';

interface LatestArticlesProps {
  articles: NewsArticle[];
  title: string;
  isArabic?: boolean;
}

export default function LatestArticles({ articles, title, isArabic = true }: LatestArticlesProps) {
  const latest = articles.slice(0, 5);
  if (latest.length === 0) return null;

  return (
    <div className="mt-8" dir={isArabic ? 'rtl' : 'ltr'}>
      <h2 className={`text-lg font-bold mb-4 border-b-2 border-primary pb-2 ${isArabic ? 'font-arabic' : 'font-english'}`}>
        {title}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {latest.map(article => (
          <ArticleCard key={article.id} article={article} isArabic={isArabic} />
        ))}
      </div>
    </div>
  );
}

function ArticleCard({ article, isArabic }: { article: NewsArticle; isArabic: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const { isLowData } = useDataSaving();
  const image = getResponsiveImageProps(article.image, {
    widths: isLowData ? [200, 320] : [240, 360, 480],
    quality: isLowData ? 46 : 60,
    sizes: '(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw',
  });
  const hasImage = !!image.src && !imgFailed;
  const link = getArticlePath(article as any);

  return (
    <Link
      to={link}
      className="block bg-card border border-border rounded-lg overflow-hidden news-card-hover shadow-sm"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '180px 260px' }}
    >
      {hasImage && (
        <img
          src={image.src!}
          srcSet={image.srcSet}
          sizes={image.sizes}
          alt={cleanTitle(article.title)}
          className="w-full h-auto max-h-36 object-cover bg-muted"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      )}
      <div className="p-3">
        <h3 className={`text-sm font-bold line-clamp-2 text-card-foreground ${isArabic ? 'font-arabic' : 'font-english'}`}>
          {cleanTitle(article.title)}
        </h3>
        <p className={`text-xs text-muted-foreground mt-1 ${isArabic ? 'font-arabic' : 'font-english'}`}>
          {article.source}
        </p>
      </div>
    </Link>
  );
}

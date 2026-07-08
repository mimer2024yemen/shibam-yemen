import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Article } from './useArticles';
import { readPersistedUpdatedAt, readPersistedValue, writePersistedValue } from '@/lib/persistentCache';

export const PAGE_SIZE = 50;

const LIST_FIELDS =
  'id,title,summary,image_url,video_url,category,section,author,source_name,source_url,source_id,is_breaking,is_trending,views,trend_score,tags,published_at,created_at,slug';

interface ArticlesPageResult {
  rows: Article[];
  total: number;
  totalPages: number;
}

function pageCacheKey(section?: string, category?: string | null, page?: number) {
  return `articles_page_cache::${section ?? 'all'}::${category ?? 'all'}::${page ?? 1}`;
}

async function fetchArticlesPage(opts: { section?: string; category?: string | null; page: number }): Promise<ArticlesPageResult> {
  const { section, category, page } = opts;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  let q = supabase
    .from('articles')
    .select(LIST_FIELDS, { count: 'exact' })
    .order('published_at', { ascending: false })
    .range(from, to);
  if (section) q = q.eq('section', section);
  if (category) q = q.eq('category', category);
  const { data, count, error } = await q;
  if (error) throw error;

  const result: ArticlesPageResult = {
    rows: (data || []) as Article[],
    total: count ?? 0,
    totalPages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
  };

  writePersistedValue(pageCacheKey(section, category, page), result);
  return result;
}

/**
 * Server-side paginated articles. Fetches ONE page (50 rows) + total count.
 * Keeps a local persisted copy so the homepage and sections render instantly,
 * even when the connection is slow or temporarily unavailable.
 */
export function useArticlesPage(opts: {
  section?: string;
  category?: string | null;
  page: number;
}) {
  const { section, category, page } = opts;
  const cacheKey = pageCacheKey(section, category, page);

  return useQuery({
    queryKey: ['articles-page', section ?? 'all', category ?? 'all', page],
    queryFn: () => fetchArticlesPage({ section, category, page }),
    initialData: () => readPersistedValue<ArticlesPageResult>(cacheKey),
    initialDataUpdatedAt: () => readPersistedUpdatedAt(cacheKey),
    staleTime: 5 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  });
}

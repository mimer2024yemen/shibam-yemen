import { useQuery, useMutation, useQueryClient, useInfiniteQuery, QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getArticlePath as buildArticlePath, getArticleSlug, normalizeExistingArticleSlug, safeDecodeSlug } from '@/lib/articleUrls';
import { readPersistedUpdatedAt, readPersistedValue, writePersistedValue } from '@/lib/persistentCache';

export interface Article {
  id: string;
  title: string;
  summary: string;
  content: string;
  image_url: string | null;
  video_url?: string | null;
  category: string;
  section: string;
  author: string;
  source_name: string;
  source_url: string | null;
  source_id: string | null;
  is_breaking: boolean;
  is_trending: boolean;
  views: number;
  trend_score: number;
  tags: string[];
  published_at: string;
  created_at: string;
  slug?: string | null;
}

const LIST_FIELDS =
  'id,title,summary,image_url,video_url,category,section,author,source_name,source_url,source_id,is_breaking,is_trending,views,trend_score,tags,published_at,created_at,slug';

const PAGE_SIZE = 100;

export function useInfiniteArticles(section?: string) {
  return useInfiniteQuery({
    queryKey: ['articles-infinite', section ?? 'all'],
    initialPageParam: 0,
    queryFn: async ({ pageParam = 0 }) => {
      const from = pageParam as number;
      const to = from + PAGE_SIZE - 1;
      let query = supabase
        .from('articles')
        .select(LIST_FIELDS)
        .order('published_at', { ascending: false })
        .range(from, to);
      if (section) query = query.eq('section', section);
      const { data, error } = await query;
      if (error) throw error;
      return { rows: (data || []) as Article[], nextOffset: (data?.length || 0) === PAGE_SIZE ? from + PAGE_SIZE : null };
    },
    getNextPageParam: (last) => last.nextOffset,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

const LS_CACHE_KEY = (section?: string) => `articles_cache_${section ?? 'all'}`;
const ARTICLE_CACHE_KEY = (idOrSlug: string) => `article_cache_${normalizeExistingArticleSlug(idOrSlug) || idOrSlug}`;
const LS_MAX = 200;

function readLsCache(section?: string): Article[] | undefined {
  try {
    const raw = localStorage.getItem(LS_CACHE_KEY(section));
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as Article[];
  } catch {}
  return;
}

function writeLsCache(section: string | undefined, rows: Article[]) {
  try {
    localStorage.setItem(LS_CACHE_KEY(section), JSON.stringify(rows.slice(0, LS_MAX)));
  } catch {}
}

function readArticleCache(idOrSlug: string): Article | undefined {
  const candidates = Array.from(new Set([
    idOrSlug,
    safeDecodeSlug(idOrSlug),
    normalizeExistingArticleSlug(idOrSlug),
  ].map((value) => String(value || '').trim()).filter(Boolean)));

  for (const candidate of candidates) {
    const hit = readPersistedValue<Article>(ARTICLE_CACHE_KEY(candidate));
    if (hit) return hit;
  }

  return undefined;
}

function writeArticleCache(article: Article) {
  const keys = Array.from(new Set([
    article.id,
    String(article.slug || '').trim(),
    normalizeExistingArticleSlug(article.slug),
  ].filter(Boolean)));

  keys.forEach((key) => writePersistedValue(ARTICLE_CACHE_KEY(String(key)), article));
}

export async function fetchArticleByIdOrSlug(idOrSlug: string): Promise<Article> {
  const candidates = Array.from(new Set([
    idOrSlug,
    safeDecodeSlug(idOrSlug),
    normalizeExistingArticleSlug(idOrSlug),
  ].map((value) => String(value || '').trim()).filter(Boolean)));

  const uuidCandidate = candidates.find((value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));
  if (uuidCandidate) {
    const { data, error } = await supabase.from('articles').select('*').eq('id', uuidCandidate).single();
    if (!error && data) {
      writeArticleCache(data as Article);
      return data as Article;
    }
  }

  if (candidates.length > 0) {
    const { data, error } = await supabase.from('articles').select('*').in('slug', candidates).limit(1);
    if (!error && data && data[0]) {
      writeArticleCache(data[0] as Article);
      return data[0] as Article;
    }
  }

  const { data: data2, error: error2 } = await supabase.from('articles').select('*').eq('id', idOrSlug).single();
  if (error2) throw error2;
  writeArticleCache(data2 as Article);
  return data2 as Article;
}

export function prefetchArticle(queryClient: QueryClient, article: Pick<Article, 'id' | 'slug' | 'title'> | string) {
  const key = typeof article === 'string' ? article : getArticleSlug(article);
  return queryClient.prefetchQuery({
    queryKey: ['article', key],
    queryFn: () => fetchArticleByIdOrSlug(key),
    staleTime: 10 * 60 * 1000,
  });
}

export function useArticles(section?: string, _limit?: number) {
  return useQuery({
    queryKey: ['articles', section ?? 'all'],
    queryFn: async () => {
      const BATCH = 500;
      const MAX = 2000;
      const all: Article[] = [];
      for (let offset = 0; offset < MAX; offset += BATCH) {
        let query = supabase
          .from('articles')
          .select(LIST_FIELDS)
          .order('published_at', { ascending: false })
          .range(offset, offset + BATCH - 1);
        if (section) query = query.eq('section', section);
        const { data, error } = await query;
        if (error) throw error;
        const rows = (data || []) as Article[];
        all.push(...rows);
        if (rows.length < BATCH) break;
      }
      writeLsCache(section, all);
      try { localStorage.setItem(LS_CACHE_KEY(section) + '_ts', String(Date.now())); } catch {}
      return all;
    },
    initialData: () => readLsCache(section),
    initialDataUpdatedAt: () => {
      const raw = localStorage.getItem(LS_CACHE_KEY(section) + '_ts');
      return raw ? Number(raw) : 0;
    },
    staleTime: 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  });
}

export function useArticle(idOrSlug: string) {
  const qc = useQueryClient();
  const normalized = normalizeExistingArticleSlug(idOrSlug);
  return useQuery({
    queryKey: ['article', idOrSlug],
    queryFn: () => fetchArticleByIdOrSlug(idOrSlug),
    enabled: !!idOrSlug,
    initialData: () => readArticleCache(idOrSlug),
    initialDataUpdatedAt: () => readPersistedUpdatedAt(ARTICLE_CACHE_KEY(normalized || idOrSlug)),
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    placeholderData: () => {
      const candidates = Array.from(new Set([
        idOrSlug,
        safeDecodeSlug(idOrSlug),
        normalized,
      ].map((value) => String(value || '').trim()).filter(Boolean)));

      for (const candidate of candidates) {
        const hit = qc.getQueryData<Article>(['article', candidate]);
        if (hit?.content) return hit;
      }

      const persisted = readArticleCache(idOrSlug);
      return persisted?.content ? persisted : undefined;
    },
  });
}

export function useRelatedArticles(params: { articleId?: string | null; category?: string | null; section?: string | null; limit?: number }) {
  const { articleId, category, section, limit = 5 } = params;
  return useQuery({
    queryKey: ['related-articles', articleId ?? 'none', category ?? 'none', section ?? 'none', limit],
    enabled: !!articleId && !!category && !!section,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select(LIST_FIELDS)
        .eq('category', category)
        .eq('section', section)
        .neq('id', articleId as string)
        .order('published_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []) as Article[];
    },
  });
}

export function useLatestArticles(params: { articleId?: string | null; section?: string | null; limit?: number }) {
  const { articleId, section, limit = 6 } = params;
  return useQuery({
    queryKey: ['latest-articles', articleId ?? 'none', section ?? 'none', limit],
    enabled: !!section,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      let query = supabase
        .from('articles')
        .select(LIST_FIELDS)
        .eq('section', section as string)
        .order('published_at', { ascending: false })
        .limit(limit + (articleId ? 1 : 0));
      if (articleId) query = query.neq('id', articleId);
      const { data, error } = await query;
      if (error) throw error;
      return ((data || []) as Article[]).slice(0, limit);
    },
  });
}

function patchListCaches(qc: ReturnType<typeof useQueryClient>, updater: (rows: Article[]) => Article[]) {
  qc.setQueriesData<Article[]>({ queryKey: ['articles'] }, (old) => (old ? updater(old) : old));
  qc.setQueriesData<any>({ queryKey: ['articles-infinite'] }, (old: any) => {
    if (!old?.pages) return old;
    return { ...old, pages: old.pages.map((p: any) => ({ ...p, rows: updater(p.rows) })) };
  });
}

export function useUpsertArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (article: Partial<Article> & { id?: string }) => {
      if (article.id) {
        const { error, data } = await supabase.from('articles').update(article as any).eq('id', article.id).select().single();
        if (error) throw error;
        return data as Article;
      }
      const { error, data } = await supabase.from('articles').insert([article as any]).select().single();
      if (error) throw error;
      return data as Article;
    },
    onSuccess: (saved) => {
      if (!saved) return;
      patchListCaches(qc, (rows) => {
        const idx = rows.findIndex((r) => r.id === saved.id);
        if (idx >= 0) {
          const next = rows.slice();
          next[idx] = { ...rows[idx], ...saved };
          return next;
        }
        return [saved, ...rows];
      });
      qc.setQueryData(['article', saved.id], saved);
      if (saved.slug) {
        qc.setQueryData(['article', saved.slug], saved);
        qc.setQueryData(['article', normalizeExistingArticleSlug(saved.slug)], saved);
      }
      writeArticleCache(saved);
    },
  });
}

export function useDeleteArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('articles').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['articles'] });
      await qc.cancelQueries({ queryKey: ['articles-infinite'] });
      const snapshots = {
        flat: qc.getQueriesData<Article[]>({ queryKey: ['articles'] }),
        infinite: qc.getQueriesData<any>({ queryKey: ['articles-infinite'] }),
      };
      patchListCaches(qc, (rows) => rows.filter((r) => r.id !== id));
      return snapshots;
    },
    onError: (_err, _id, ctx) => {
      ctx?.flat?.forEach(([key, data]) => qc.setQueryData(key, data));
      ctx?.infinite?.forEach(([key, data]) => qc.setQueryData(key, data));
    },
  });
}

export function useBulkDeleteArticles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) return 0;
      const { data, error } = await supabase.rpc('bulk_delete_articles', { ids });
      if (error) throw error;
      return (data as number) ?? ids.length;
    },
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['articles'] });
      await qc.cancelQueries({ queryKey: ['articles-infinite'] });
      const idSet = new Set(ids);
      const snapshots = {
        flat: qc.getQueriesData<Article[]>({ queryKey: ['articles'] }),
        infinite: qc.getQueriesData<any>({ queryKey: ['articles-infinite'] }),
      };
      patchListCaches(qc, (rows) => rows.filter((r) => !idSet.has(r.id)));
      return snapshots;
    },
    onError: (_err, _ids, ctx) => {
      ctx?.flat?.forEach(([key, data]) => qc.setQueryData(key, data));
      ctx?.infinite?.forEach(([key, data]) => qc.setQueryData(key, data));
    },
  });
}

export function getArticlePath(article: { slug?: string | null; id: string; title?: string | null }): string {
  return buildArticlePath(article);
}

export const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://ecwrdujgwccbapcofjly.supabase.co';
export const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjd3JkdWpnd2NjYmFwY29mamx5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMjA3ODMsImV4cCI6MjEwNDg5Njc4M30.WjYMQie5KP1KWsGcxIFLDMZZ7qBvJUecVpv9AZPAuRg';

const baseHeaders = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  Accept: 'application/json',
};

export async function supabaseRest(pathname, searchParams = {}, options = {}) {
  const url = new URL(`${SUPABASE_URL}/rest/v1/${pathname}`);
  Object.entries(searchParams).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    url.searchParams.set(key, String(value));
  });

  return fetch(url, {
    ...options,
    headers: {
      ...baseHeaders,
      ...(options.headers || {}),
    },
  });
}

export async function fetchArticles({ select, order = 'published_at.desc', limit = 5000, gtePublishedAt } = {}) {
  const response = await supabaseRest('articles', {
    select,
    order,
    limit,
    ...(gtePublishedAt ? { published_at: `gte.${gtePublishedAt}` } : {}),
  });

  if (!response.ok) {
    throw new Error(`Supabase articles request failed with ${response.status}`);
  }

  return response.json();
}

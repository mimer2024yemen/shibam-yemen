const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://ecwrdujgwccbapcofjly.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjd3JkdWpnd2NjYmFwY29mamx5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzMjA3ODMsImV4cCI6MjEwNDg5Njc4M30.WjYMQie5KP1KWsGcxIFLDMZZ7qBvJUecVpv9AZPAuRg';

function respond(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType);
  res.end(body);
}

function isInlineDataImage(value) {
  return /^data:image\/([a-z0-9.+-]+);base64,/i.test(String(value || '').trim());
}

function parseInlineDataImage(value) {
  const input = String(value || '').trim();
  const match = input.match(/^data:(image\/([a-z0-9.+-]+));base64,([a-z0-9+/=\r\n]+)$/i);
  if (!match) return null;

  const mimeType = match[1].toLowerCase();
  const format = match[2].toLowerCase();
  const base64 = match[3].replace(/\s+/g, '');

  try {
    const buffer = Buffer.from(base64, 'base64');
    if (!buffer.length) return null;
    return { mimeType, format, buffer };
  } catch {
    return null;
  }
}

async function fetchArticleImage(id) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    Accept: 'application/json',
  };

  const url = `${SUPABASE_URL}/rest/v1/articles?select=id,image_url&id=eq.${encodeURIComponent(String(id || '').trim())}&limit=1`;
  const response = await fetch(url, { headers, cache: 'no-store' });
  if (!response.ok) return null;
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

export default async function handler(req, res) {
  try {
    const id = String(req.query?.id || '').trim();
    if (!id) return respond(res, 400, 'Missing article id');

    const article = await fetchArticleImage(id);
    const rawImage = String(article?.image_url || '').trim();
    if (!article || !isInlineDataImage(rawImage)) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.end();
      return;
    }

    const parsed = parseInlineDataImage(rawImage);
    if (!parsed) {
      res.statusCode = 422;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.end();
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', parsed.mimeType);
    res.setHeader('Content-Length', String(parsed.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('Content-Disposition', `inline; filename="article-image.${parsed.format === 'jpeg' ? 'jpg' : parsed.format}"`);
    res.end(parsed.buffer);
  } catch (error) {
    console.error('article-image handler error', error);
    res.statusCode = 500;
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.end();
  }
}

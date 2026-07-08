import { supabaseRest } from './_lib/supabase.js';
import { SITE_URL, getArticleUrl, xmlEscape } from './_lib/article-url.js';

const SITE_NAME = 'شبام اليمن';
const SITE_NAME_ALT = 'ShibamYemen';
const FEED_URL = `${SITE_URL}/rss.xml`;
const MAX_ITEMS = 100;

function respond(res, status, body, contentType = 'application/rss+xml; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600');
  res.end(body);
}

function decodeHtml(text = '') {
  return String(text)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#124;/g, '|')
    .replace(/&#8230;/g, '…');
}

function stripHtml(text = '') {
  return decodeHtml(text)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function trimText(text = '', max = 280) {
  const value = stripHtml(text).replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(1, max - 1)).trim()}…`;
}

function cdata(value = '') {
  return `<![CDATA[${String(value).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

function isAbsoluteHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || '').trim());
}

function isInlineDataImage(value) {
  return /^data:image\/[a-z0-9.+-]+;base64,/i.test(String(value || '').trim());
}

function safeAbsoluteUrl(value) {
  const raw = decodeHtml(String(value || '')).trim();
  if (!raw) return null;
  if (raw.startsWith('/')) return `${SITE_URL}${raw}`;
  if (!isAbsoluteHttpUrl(raw)) return null;

  try {
    return new URL(raw).toString();
  } catch {
    return null;
  }
}

function extractFirstTagUrl(html, tagName) {
  const pattern = new RegExp(`<${tagName}\\b[^>]*\\bsrc\\s*=\\s*(?:"([^"]+)"|'([^']+)'|([^\\s>]+))`, 'i');
  const match = decodeHtml(String(html || '')).match(pattern);
  return (match?.[1] || match?.[2] || match?.[3] || '').trim() || null;
}

function resolveImageUrl(article) {
  const direct = decodeHtml(String(article?.image_url || '')).trim();
  if (isInlineDataImage(direct) && article?.id) {
    return `${SITE_URL}/api/article-image?id=${encodeURIComponent(String(article.id))}`;
  }

  const directAbsolute = safeAbsoluteUrl(direct);
  if (directAbsolute) return directAbsolute;

  const embedded = safeAbsoluteUrl(extractFirstTagUrl(`${article?.summary || ''} ${article?.content || ''}`, 'img'));
  return embedded || null;
}

function resolveVideoUrl(article) {
  const directAbsolute = safeAbsoluteUrl(article?.video_url);
  if (directAbsolute) return directAbsolute;

  const embedded = safeAbsoluteUrl(extractFirstTagUrl(article?.content || '', 'video'));
  return embedded || null;
}

function hasHtml(text = '') {
  return /<[^>]+>/.test(String(text || ''));
}

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function textToHtml(text = '') {
  const value = stripHtml(text);
  if (!value) return '';
  return value
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`)
    .join('\n');
}

function inferMimeType(url, medium) {
  const normalized = String(url || '').toLowerCase().split('?')[0].split('#')[0];
  const typeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/x-m4v',
    '.m3u8': 'application/vnd.apple.mpegurl',
  };

  for (const [ext, mime] of Object.entries(typeMap)) {
    if (normalized.endsWith(ext)) return mime;
  }

  return medium === 'video' ? 'video/mp4' : 'image/jpeg';
}

function buildContentEncoded(article, imageUrl, videoUrl) {
  const rawContent = decodeHtml(String(article?.content || '')).trim();
  const rawSummary = decodeHtml(String(article?.summary || '')).trim();
  const body = rawContent
    ? (hasHtml(rawContent) ? rawContent : textToHtml(rawContent))
    : textToHtml(rawSummary);

  const mediaBlocks = [];
  if (imageUrl) {
    mediaBlocks.push(`<figure><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(stripHtml(article?.title || SITE_NAME))}" /></figure>`);
  }
  if (videoUrl) {
    mediaBlocks.push(`<p><a href="${escapeHtml(videoUrl)}">مشاهدة الفيديو</a></p>`);
  }

  const html = [...mediaBlocks, body].filter(Boolean).join('\n');
  return html ? `\n    <content:encoded>${cdata(html)}</content:encoded>` : '';
}

function buildMediaXml(article, imageUrl, videoUrl) {
  const parts = [];
  const primaryMediaUrl = videoUrl || imageUrl;

  if (primaryMediaUrl) {
    const medium = videoUrl ? 'video' : 'image';
    parts.push(`\n    <enclosure url="${xmlEscape(primaryMediaUrl)}" type="${xmlEscape(inferMimeType(primaryMediaUrl, medium))}" />`);
  }

  if (imageUrl) {
    parts.push(`\n    <media:content url="${xmlEscape(imageUrl)}" medium="image" type="${xmlEscape(inferMimeType(imageUrl, 'image'))}" />`);
    parts.push(`\n    <media:thumbnail url="${xmlEscape(imageUrl)}" />`);
  }

  if (videoUrl) {
    parts.push(`\n    <media:content url="${xmlEscape(videoUrl)}" medium="video" type="${xmlEscape(inferMimeType(videoUrl, 'video'))}" />`);
  }

  return parts.join('');
}

function buildFeed(items = [], lastBuildDate = new Date().toUTCString()) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${xmlEscape(`${SITE_NAME} | RSS`)}</title>
    <link>${xmlEscape(SITE_URL)}</link>
    <description>${xmlEscape('آخر أخبار شبام اليمن العربية والعالمية مع الملخص والنص الكامل والوسائط المرفقة.')}</description>
    <language>ar</language>
    <generator>${xmlEscape(`${SITE_NAME_ALT} RSS 2.0`)}</generator>
    <lastBuildDate>${xmlEscape(lastBuildDate)}</lastBuildDate>
    <ttl>5</ttl>
    <atom:link href="${xmlEscape(FEED_URL)}" rel="self" type="application/rss+xml" />${items.join('')}
  </channel>
</rss>`;
}

export default async function handler(_req, res) {
  try {
    const nowIso = new Date().toISOString();
    const response = await supabaseRest('articles', {
      select: 'id,slug,title,summary,content,image_url,video_url,category,section,author,source_name,published_at,created_at',
      order: 'published_at.desc',
      limit: MAX_ITEMS,
      published_at: `lte.${nowIso}`,
    });

    if (!response.ok) {
      throw new Error(`Supabase RSS request failed with ${response.status}`);
    }

    const articles = await response.json();

    const items = (articles || []).map((article) => {
      const link = getArticleUrl(article);
      const title = stripHtml(article.title || SITE_NAME);
      const description = trimText(article.summary || article.content || article.title || '', 320);
      const author = stripHtml(article.author || article.source_name || SITE_NAME).trim() || SITE_NAME;
      const category = stripHtml(article.category || article.section || '').trim();
      const section = stripHtml(article.section || '').trim();
      const imageUrl = resolveImageUrl(article);
      const videoUrl = resolveVideoUrl(article);
      const mediaXml = buildMediaXml(article, imageUrl, videoUrl);
      const contentEncoded = buildContentEncoded(article, imageUrl, videoUrl);
      const pubDate = new Date(article.published_at || article.created_at || Date.now()).toUTCString();

      return `
    <item>
      <title>${xmlEscape(title)}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <description>${cdata(description)}</description>
      <pubDate>${xmlEscape(pubDate)}</pubDate>
      <author>${xmlEscape(author)}</author>
      <dc:creator>${cdata(author)}</dc:creator>${category ? `
      <category>${xmlEscape(category)}</category>` : ''}${section && section !== category ? `
      <category>${xmlEscape(section)}</category>` : ''}${mediaXml}${contentEncoded}
    </item>`;
    });

    const lastBuildDate = articles?.[0]?.published_at ? new Date(articles[0].published_at).toUTCString() : new Date().toUTCString();
    return respond(res, 200, buildFeed(items, lastBuildDate));
  } catch (error) {
    console.error('rss handler error', error);
    return respond(res, 200, buildFeed([], new Date().toUTCString()));
  }
}

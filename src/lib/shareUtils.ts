import type { NewsArticle } from '@/data/mockNews';
import { getArticleUrl } from '@/lib/articleUrls';

const SITE_NAME = 'ShibamYemen';
const HASHTAG = '#ShibamYemen';

function articleUrl(article: NewsArticle) {
  return getArticleUrl(article as any);
}

export function shareToWhatsApp(article: NewsArticle) {
  const url = articleUrl(article);
  // Keep the URL first and avoid long prefixed text so WhatsApp reliably generates a link preview.
  const text = `${url}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}

export function shareToTwitter(article: NewsArticle) {
  const url = articleUrl(article);
  const text = `${article.title} - ${SITE_NAME}`;
  window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
}

export function shareToTelegram(article: NewsArticle) {
  const url = articleUrl(article);
  const text = `${article.title} - ${SITE_NAME}\n\n${article.summary}\n\n${HASHTAG}`;
  window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank');
}

export function shareToFacebook(article: NewsArticle) {
  const url = articleUrl(article);
  window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
}

export function copyLink(article: NewsArticle) {
  const url = articleUrl(article);
  // Copy the raw URL only. Several apps fail to build a rich preview when extra text is included.
  navigator.clipboard.writeText(url);
}

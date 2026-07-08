const EXPLICIT_SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
const CANONICAL_SITE_URL = 'https://mimer2024yemen.github.io/shibam-yemen';

export const SITE_BASE_URL = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function isLocalOrigin(origin: string) {
  try {
    const hostname = new URL(origin).hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

export const SITE_URL = EXPLICIT_SITE_URL || (typeof window !== "undefined"
  ? (isLocalOrigin(window.location.origin)
      ? new URL(SITE_BASE_URL, window.location.origin).toString().replace(/\/$/, "")
      : CANONICAL_SITE_URL)
  : CANONICAL_SITE_URL);

export function absoluteSiteUrl(path = "/") {
  const normalizedPath = path === "/" ? "" : path.replace(/^\/+/, "");
  return new URL(normalizedPath, `${SITE_URL}/`).toString();
}

export function publicAssetUrl(path: string) {
  return new URL(path.replace(/^\/+/, ''), `${SITE_URL}/`).toString();
}

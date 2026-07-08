export interface ProxiedImageOptions {
  width?: number;
  quality?: number;
}

export interface ResponsiveImageOptions extends ProxiedImageOptions {
  widths?: number[];
  sizes?: string;
}

function isDirectLocalAsset(url: string) {
  return url.startsWith('/') || url.startsWith('./') || url.startsWith('../');
}

function getProxyBasePath() {
  if (typeof window !== 'undefined') {
    const { hostname, origin } = window.location;
    if (!/github\.io$/i.test(hostname)) return `${origin}/api/image-proxy`;
  }

  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  return projectId ? `https://${projectId}.supabase.co/functions/v1/image-proxy` : '/api/image-proxy';
}

export function getProxiedImageUrl(url: string | null | undefined, options: ProxiedImageOptions = {}): string | null {
  if (!url) return null;

  if (
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    url.includes('supabase.co/storage') ||
    isDirectLocalAsset(url)
  ) {
    return url;
  }

  const proxyBase = getProxyBasePath();
  if (!proxyBase) return url;

  const params = new URLSearchParams({ url });
  if (options.width) params.set('w', String(Math.max(64, Math.min(2048, Math.round(options.width)))));
  if (options.quality) params.set('q', String(Math.max(35, Math.min(85, Math.round(options.quality)))));
  return `${proxyBase}?${params.toString()}`;
}

export function getResponsiveImageProps(url: string | null | undefined, options: ResponsiveImageOptions = {}) {
  const { widths = [320, 480, 640, 960], quality = 62, sizes } = options;
  const src = getProxiedImageUrl(url, { width: widths[widths.length - 1], quality });
  if (!src) return { src: null, srcSet: undefined, sizes };

  const srcSet = widths
    .map((width) => getProxiedImageUrl(url, { width, quality }))
    .filter(Boolean)
    .map((item, index) => `${item} ${widths[index]}w`)
    .join(', ');

  return {
    src,
    srcSet: srcSet || undefined,
    sizes,
  };
}

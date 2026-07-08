import sharp from 'sharp';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);

function isPrivateIp(hostname) {
  return /^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.)/.test(hostname);
}

function badRequest(res, message) {
  res.statusCode = 400;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(message);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pickOutputFormat(contentType, acceptHeader = '') {
  if (contentType.includes('svg') || contentType.includes('gif')) return null;
  if (acceptHeader.includes('image/avif')) return 'avif';
  if (acceptHeader.includes('image/webp')) return 'webp';
  if (contentType.includes('png')) return 'png';
  return 'jpeg';
}

function contentTypeFor(format, fallback) {
  switch (format) {
    case 'avif': return 'image/avif';
    case 'webp': return 'image/webp';
    case 'png': return 'image/png';
    case 'jpeg': return 'image/jpeg';
    default: return fallback;
  }
}

export default async function handler(req, res) {
  try {
    const rawUrl = String(req.query?.url || '').trim();
    if (!rawUrl) return badRequest(res, 'Missing image url');

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return badRequest(res, 'Invalid image url');
    }

    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return badRequest(res, 'Unsupported protocol');
    if (BLOCKED_HOSTS.has(parsed.hostname) || isPrivateIp(parsed.hostname)) return badRequest(res, 'Blocked hostname');

    const width = clamp(Number(req.query?.w || 0) || 0, 0, 2048);
    const quality = clamp(Number(req.query?.q || 64) || 64, 35, 85);

    const upstream = await fetch(parsed.toString(), {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; ShibamYemenImageProxy/2.0; +https://mimer2024yemen.github.io/shibam-yemen)',
        'accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'accept-language': 'en-US,en;q=0.9,ar;q=0.8',
        'referer': 'https://mimer2024yemen.github.io/shibam-yemen/',
      },
      redirect: 'follow',
    });

    if (!upstream.ok) {
      res.statusCode = upstream.status;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.end();
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/')) {
      return badRequest(res, 'Upstream resource is not an image');
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    const format = pickOutputFormat(contentType, String(req.headers.accept || ''));
    const shouldTransform = Boolean(format) && (width > 0 || format === 'avif' || format === 'webp');

    let output = buffer;
    let responseType = contentType;

    if (shouldTransform && format) {
      const image = sharp(buffer, { failOn: 'none', limitInputPixels: 64 * 1024 * 1024 }).rotate();
      const metadata = await image.metadata();
      if (width > 0 && metadata.width && metadata.width > width) {
        image.resize({ width, withoutEnlargement: true, fit: 'inside' });
      }

      if (format === 'avif') image.avif({ quality, effort: 4 });
      else if (format === 'webp') image.webp({ quality, effort: 4 });
      else if (format === 'png') image.png({ quality, compressionLevel: 9, adaptiveFiltering: true });
      else image.jpeg({ quality, mozjpeg: true });

      output = await image.toBuffer();
      responseType = contentTypeFor(format, contentType);
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', responseType);
    res.setHeader('Content-Length', String(output.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('Vary', 'Accept');
    const etag = upstream.headers.get('etag');
    if (etag) res.setHeader('ETag', etag);
    const lastModified = upstream.headers.get('last-modified');
    if (lastModified) res.setHeader('Last-Modified', lastModified);
    res.end(output);
  } catch (error) {
    console.error('image proxy error', error);
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.end();
  }
}

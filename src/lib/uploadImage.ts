import { supabase } from '@/integrations/supabase/client';

const MAX_DIMENSION = 1600;
const COMPRESS_THRESHOLD_BYTES = 350 * 1024;
const TARGET_TYPE = 'image/webp';
const TARGET_QUALITY = 0.82;

function sanitizeExtension(fileName: string, fallback: string) {
  const ext = fileName.split('.').pop()?.toLowerCase().trim();
  return ext || fallback;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to read image file'));
    };
    image.src = objectUrl;
  });
}

async function optimizeImageForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined') return file;
  if (!file.type.startsWith('image/')) return file;
  if (/image\/(svg\+xml|gif)/i.test(file.type)) return file;
  if (file.size <= COMPRESS_THRESHOLD_BYTES) return file;

  const image = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
  const width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
  const height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return file;

  context.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), TARGET_TYPE, TARGET_QUALITY);
  });

  if (!blob || blob.size >= file.size) return file;

  const optimizedName = file.name.replace(/\.[^.]+$/, '') || 'image';
  return new File([blob], `${optimizedName}.webp`, {
    type: TARGET_TYPE,
    lastModified: Date.now(),
  });
}

export async function uploadNewsImage(file: File): Promise<string> {
  const uploadFile = await optimizeImageForUpload(file);
  const ext = sanitizeExtension(uploadFile.name, uploadFile.type.includes('webp') ? 'webp' : 'jpg');
  const fileName = `images/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage.from('news-images').upload(fileName, uploadFile, {
    cacheControl: '31536000',
    upsert: false,
    contentType: uploadFile.type || file.type || 'image/jpeg',
  });

  if (error) throw error;

  const { data } = supabase.storage.from('news-images').getPublicUrl(fileName);
  return data.publicUrl;
}

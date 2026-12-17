import imageCompression from 'browser-image-compression';
import { api } from './api';
import type { Media } from './types';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

export function validateFile(file: File, allowVideo = true): string | null {
  if (IMAGE_TYPES.includes(file.type)) return file.size > 25 * 1024 * 1024 ? 'Image is larger than 25 MB' : null;
  if (allowVideo && VIDEO_TYPES.includes(file.type)) return file.size > 50 * 1024 * 1024 ? 'Videos must be 50 MB or less' : null;
  return allowVideo ? 'Use a JPG, PNG, WebP, GIF, MP4, MOV or WebM file' : 'Use a JPG, PNG, WebP or GIF image';
}

async function imageSize(file: Blob): Promise<{ w: number; h: number }> {
  try {
    const bmp = await createImageBitmap(file);
    const s = { w: bmp.width, h: bmp.height };
    bmp.close();
    return s;
  } catch {
    return { w: 1080, h: 1350 };
  }
}

/** Compresses images client-side (max 1600px, ~1.2 MB), then uploads. Videos are uploaded as-is. */
export async function uploadMedia(file: File, folder: 'posts' | 'stories' | 'avatars' | 'progress', onProgress?: (pct: number) => void): Promise<Media> {
  let blob: Blob = file;
  const isImage = IMAGE_TYPES.includes(file.type);
  if (isImage && file.type !== 'image/gif') {
    blob = await imageCompression(file, { maxSizeMB: 1.2, maxWidthOrHeight: folder === 'avatars' ? 512 : 1600, useWebWorker: true, fileType: 'image/webp', initialQuality: 0.85 });
  }
  const dims = isImage ? await imageSize(blob) : { w: 1080, h: 1920 };
  const fd = new FormData();
  fd.append('file', blob, file.name.replace(/\.[^.]+$/, isImage && file.type !== 'image/gif' ? '.webp' : '$&'));
  const res = await api.post<{ url: string; type: 'image' | 'video' }>(`/uploads?folder=${folder}`, fd, {
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return { url: res.data.url, type: res.data.type, ...dims };
}

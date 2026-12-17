import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';

/**
 * Media storage. Uses Cloudinary when CLOUDINARY_URL is set, otherwise local disk under DATA_DIR/uploads
 * (served at /uploads by the API). Returns a URL the client can render directly.
 */
export const UPLOAD_DIR = path.join(env.DATA_DIR, 'uploads');
const useCloudinary = Boolean(env.CLOUDINARY_URL);
if (useCloudinary) cloudinary.config({ secure: true });

export async function saveFile(buf: Buffer, ext: string, kind: 'image' | 'video', folder: string): Promise<string> {
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '');
  if (useCloudinary) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `fitforge/${safeFolder}`, resource_type: kind },
        (err, result) => (err || !result ? reject(err) : resolve(result.secure_url)),
      );
      stream.end(buf);
    });
  }
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  const dir = path.join(UPLOAD_DIR, safeFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buf);
  return `/uploads/${safeFolder}/${name}`;
}

/** Best-effort delete for local files (Cloudinary assets are left to its lifecycle rules). */
export async function deleteFile(url: string): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  const rel = url.replace(/^\/uploads\//, '');
  const full = path.resolve(UPLOAD_DIR, rel);
  if (!full.startsWith(path.resolve(UPLOAD_DIR))) return;
  await fs.unlink(full).catch(() => undefined);
}

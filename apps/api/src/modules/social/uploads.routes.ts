import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { IMAGE_MAX, VIDEO_MAX, sniffMime, uploadSingle } from '../../middleware/upload';
import { saveFile } from '../../services/storage';
import { ah } from '../../utils/async';
import { badRequest } from '../../utils/AppError';

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

const FOLDERS = new Set(['posts', 'stories', 'avatars', 'progress']);

/**
 * Multipart upload (field "file"). Real type is sniffed from bytes: JPEG/PNG/WebP/GIF ≤ 10 MB, MP4/MOV/WebM ≤ 50 MB.
 * Images are expected to be compressed client-side first.
 */
uploadsRouter.post(
  '/',
  writeLimiter,
  uploadSingle,
  ah(async (req, res) => {
    if (!req.file) throw badRequest('No file received');
    const folder = String(req.query.folder ?? 'posts');
    if (!FOLDERS.has(folder)) throw badRequest('Invalid folder');
    const type = sniffMime(req.file.buffer);
    if (!type) throw badRequest('Unsupported file type. Use JPG, PNG, WebP, GIF, MP4, MOV or WebM.');
    if (type.kind === 'image' && req.file.size > IMAGE_MAX) throw badRequest('Images must be 10 MB or less');
    if (type.kind === 'video' && req.file.size > VIDEO_MAX) throw badRequest('Videos must be 50 MB or less');
    if (type.kind === 'video' && folder !== 'posts' && folder !== 'stories') throw badRequest('Videos are only allowed in posts and stories');
    const url = await saveFile(req.file.buffer, type.ext, type.kind, folder);
    res.status(201).json({ url, type: type.kind, mime: type.mime, size: req.file.size });
  }),
);

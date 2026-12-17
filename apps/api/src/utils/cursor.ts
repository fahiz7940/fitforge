import { Types, type FilterQuery } from 'mongoose';
import { badRequest } from './AppError';

/**
 * Cursor pagination on (createdAt desc, _id desc). The cursor is opaque base64url JSON {t, id}.
 * Fetch limit+1 docs and call `page()` to build {items, nextCursor}.
 */
export interface Cursor {
  t: string;
  id: string;
}

export function encodeCursor(doc: { createdAt?: Date; _id: unknown }): string {
  return Buffer.from(JSON.stringify({ t: (doc.createdAt ?? new Date()).toISOString(), id: String(doc._id) })).toString('base64url');
}

export function decodeCursor(raw?: unknown): Cursor | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Cursor;
    if (!c.t || !Types.ObjectId.isValid(c.id) || Number.isNaN(Date.parse(c.t))) throw new Error('bad');
    return c;
  } catch {
    throw badRequest('Invalid cursor');
  }
}

/** Mongo filter selecting documents strictly "older" than the cursor (dateField desc, _id desc). */
export function cursorFilter<T>(raw: unknown, dateField = 'createdAt'): FilterQuery<T> {
  const c = decodeCursor(raw);
  if (!c) return {};
  const t = new Date(c.t);
  const id = new Types.ObjectId(c.id);
  return { $or: [{ [dateField]: { $lt: t } }, { [dateField]: t, _id: { $lt: id } }] } as FilterQuery<T>;
}

export function parseLimit(raw: unknown, def = 20, max = 50): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return def;
  return Math.min(max, Math.floor(n));
}

export function page<T extends { _id: unknown; createdAt?: Date }>(docs: T[], limit: number, dateField: keyof T = 'createdAt' as keyof T) {
  const hasMore = docs.length > limit;
  const items = hasMore ? docs.slice(0, limit) : docs;
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor({ createdAt: last[dateField] as unknown as Date, _id: last._id }) : null,
  };
}

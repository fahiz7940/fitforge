import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { verifyAccessToken } from '../modules/auth/tokens';

let io: Server | null = null;

/**
 * Socket.IO server. Clients authenticate with their access token in the handshake.
 * Rooms: user:{id} (notifications), challenge:{id} (live leaderboard), post:{id} (live comments).
 */
export function initRealtime(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: env.webOrigins, credentials: true },
    path: '/socket.io',
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('unauthorized'));
    try {
      const payload = verifyAccessToken(token);
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
    socket.on('join', (room: unknown) => {
      if (typeof room === 'string' && /^(challenge|post):[a-f0-9]{24}$/.test(room)) socket.join(room);
    });
    socket.on('leave', (room: unknown) => {
      if (typeof room === 'string') socket.leave(room);
    });
  });
  logger.debug('Realtime ready');
  return io;
}

/** Emit to a room; no-op when realtime isn't running (tests, scripts). */
export function emitTo(room: string, event: string, payload: unknown): void {
  io?.to(room).emit(event, payload);
}

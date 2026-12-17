import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;
let currentToken: string | null = null;

/** One shared Socket.IO connection, re-authenticated whenever the access token changes. */
export function connectSocket(token: string): Socket {
  if (socket && currentToken === token) return socket;
  currentToken = token;
  if (socket) {
    socket.auth = { token };
    socket.disconnect().connect();
    return socket;
  }
  socket = io(import.meta.env.VITE_SOCKET_URL ?? '/', { path: '/socket.io', auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
  currentToken = null;
}

import { create } from 'zustand';
import type { Me } from './types';

type Status = 'idle' | 'loading' | 'authed' | 'guest';

interface AuthState {
  user: Me | null;
  accessToken: string | null;
  status: Status;
  setSession: (token: string, user: Me) => void;
  setUser: (user: Me) => void;
  patchUser: (patch: Partial<Me>) => void;
  setToken: (token: string) => void;
  clear: () => void;
  setStatus: (s: Status) => void;
}

/** Access token lives only in memory; the refresh token is an httpOnly cookie the JS can't read. */
export const useAuth = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: 'idle',
  setSession: (accessToken, user) => set({ accessToken, user, status: 'authed' }),
  setUser: (user) => set({ user }),
  patchUser: (patch) => set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
  setToken: (accessToken) => set({ accessToken }),
  clear: () => set({ user: null, accessToken: null, status: 'guest' }),
  setStatus: (status) => set({ status }),
}));

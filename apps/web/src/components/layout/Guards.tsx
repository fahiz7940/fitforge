import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { refreshSession } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { useTheme } from '@/lib/theme';
import { toast } from '@/components/ui/Toast';
import { LogoMark } from '@/components/ui/Logo';
import type { Author } from '@/lib/types';

/** Restores the session from the refresh cookie once, then keeps the realtime socket in sync with the token. */
export function SessionBootstrap({ children }: { children: ReactNode }) {
  const { status, accessToken, setStatus, user } = useAuth();
  const qc = useQueryClient();
  const setTheme = useTheme((s) => s.set);

  useEffect(() => {
    if (status !== 'idle') return;
    setStatus('loading');
    void refreshSession();
  }, [status, setStatus]);

  // Apply the account's saved theme on login.
  useEffect(() => {
    if (user?.settings.theme) setTheme(user.settings.theme);
  }, [user?.settings.theme, setTheme]);

  useEffect(() => {
    if (!accessToken) {
      disconnectSocket();
      return;
    }
    const s = connectSocket(accessToken);
    const onNotif = (n: { text: string; type: string; actor?: Author | null }) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      const who = n.actor ? `${n.actor.name} ` : '';
      if (['badge', 'level', 'pr', 'challenge'].includes(n.type)) toast.xp(n.text);
      else toast.info(`${who}${n.text}`.trim());
    };
    s.on('notification:new', onNotif);
    return () => {
      s.off('notification:new', onNotif);
    };
  }, [accessToken, qc]);

  if (status === 'idle' || status === 'loading') return <Splash />;
  return <>{children}</>;
}

export function Splash() {
  return (
    <div className="flex min-h-dvh flex-col gap-4 items-center justify-center bg-bg" role="status" aria-label="Loading FitForge">
      <LogoMark className="h-14 w-14 animate-pulse-glow" /><span className="text-sm text-muted">Loading FitForge…</span>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status !== 'authed') return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

export function RequireOnboarded({ children }: { children: ReactNode }) {
  const user = useAuth((s) => s.user);
  if (user && !user.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const user = useAuth((s) => s.user);
  if (user?.role !== 'admin') return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  if (status === 'authed') return <Navigate to={user?.onboardingCompleted ? '/app' : '/onboarding'} replace />;
  return <>{children}</>;
}

import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Apple, Bell, Bot, CalendarCheck, Compass, Dumbbell, Flame, Home, LineChart, LogOut, Menu, MailWarning, Newspaper, Plus, Settings,
  Shield, Trophy, User, Users, UsersRound, WifiOff,
} from 'lucide-react';
import { levelFromXp } from '@fitforge/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx } from '@/lib/format';
import { useOnline } from '@/lib/hooks';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Bar } from '@/components/ui/Ring';
import { Sheet } from '@/components/ui/Sheet';
import { PageLoader } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

const NAV = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/feed', label: 'Feed', icon: Newspaper },
  { to: '/app/explore', label: 'Explore', icon: Compass },
  { to: '/app/challenges', label: 'Challenges', icon: Trophy },
  { to: '/app/plans', label: 'My Plan', icon: CalendarCheck },
  { to: '/app/log', label: 'Log workout', icon: Dumbbell },
  { to: '/app/progress', label: 'Progress', icon: LineChart },
  { to: '/app/nutrition', label: 'Nutrition', icon: Apple },
  { to: '/app/coach', label: 'AI Coach', icon: Bot },
  { to: '/app/clubs', label: 'Clubs', icon: UsersRound },
  { to: '/app/buddies', label: 'Buddy finder', icon: Users },
];

function useUnread() {
  const authed = useAuth((s) => s.status === 'authed');
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: async () => (await api.get<{ count: number }>('/notifications/unread-count')).data.count,
    enabled: authed,
    refetchInterval: 60_000,
  });
}

function UserCard() {
  const user = useAuth((s) => s.user)!;
  const lv = levelFromXp(user.xp);
  return (
    <Link to={`/app/u/${user.username}`} className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-surface-2">
      <Avatar src={user.avatarUrl} name={user.name} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user.name}</p>
        <div className="mt-1 flex items-center gap-2">
          <span className="num text-2xs text-volt-ink">LV {lv.level}</span>
          <Bar value={lv.progress} className="h-1.5" label="Level progress" />
        </div>
      </div>
      <span className="flex items-center gap-0.5 text-xs font-semibold text-warning" title="Streak">
        <Flame className="h-4 w-4" />
        {user.streak.current}
      </span>
    </Link>
  );
}

function useLogout() {
  const clear = useAuth((s) => s.clear);
  const nav = useNavigate();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => {
      clear();
      nav('/login', { replace: true });
    },
  });
}

function NavItem({ to, label, icon: Icon, end, badge, onClick }: { to: string; label: string; icon: typeof Home; end?: boolean; badge?: number; onClick?: () => void }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-base',
          isActive ? 'bg-volt/10 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-active" className="absolute left-0 top-2 h-[calc(100%-16px)] w-1 rounded-r-full bg-volt" />}
          <Icon className={cx('h-5 w-5', isActive && 'text-volt-ink')} />
          <span className="flex-1">{label}</span>
          {!!badge && <span className="num rounded-full bg-volt px-1.5 py-0.5 text-2xs font-bold text-volt-fg">{badge > 99 ? '99+' : badge}</span>}
        </>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const user = useAuth((s) => s.user)!;
  const loc = useLocation();
  const online = useOnline();
  const { data: unread = 0 } = useUnread();
  const [menuOpen, setMenuOpen] = useState(false);
  const logout = useLogout();
  const resend = useMutation({
    mutationFn: async () => (await api.post<{ devVerifyUrl?: string }>('/auth/resend-verification')).data,
    onSuccess: (d) => toast.success('Verification email sent', d.devVerifyUrl ? 'Dev mode: the link is also in the API console.' : 'Check your inbox.'),
  });

  const footerLinks = (onClick?: () => void) => (
    <>
      <NavItem to="/app/notifications" label="Notifications" icon={Bell} badge={unread} onClick={onClick} />
      <NavItem to={`/app/u/${user.username}`} label="Profile" icon={User} onClick={onClick} />
      <NavItem to="/app/settings" label="Settings" icon={Settings} onClick={onClick} />
      {user.role === 'admin' && <NavItem to="/app/admin" label="Admin" icon={Shield} onClick={onClick} />}
    </>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-toast focus:rounded-lg focus:bg-volt focus:px-4 focus:py-2 focus:text-volt-fg">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-nav hidden w-64 flex-col border-r bg-surface-1/70 px-3 py-5 backdrop-blur-xl lg:flex">
        <Link to="/app" className="mb-6 px-3" aria-label="FitForge home">
          <Logo />
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto scrollbar-none" aria-label="Main">
          {NAV.map((n) => (
            <NavItem key={n.to} {...n} />
          ))}
          <div className="my-3 border-t" />
          {footerLinks()}
        </nav>
        <div className="mt-3 border-t pt-3">
          <UserCard />
          <button onClick={() => logout.mutate()} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="glass sticky top-0 z-nav flex h-14 items-center justify-between border-x-0 border-t-0 px-3 lg:hidden">
        <IconButton label="Open menu" onClick={() => setMenuOpen(true)}>
          <Menu className="h-5 w-5" />
        </IconButton>
        <Link to="/app" aria-label="FitForge home">
          <Logo size="sm" />
        </Link>
        <Link to="/app/notifications" className="relative rounded-full p-2.5 hover:bg-surface-2" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell className="h-5 w-5" />
          {!!unread && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-volt ring-2 ring-bg" />}
        </Link>
      </header>

      <div className="lg:pl-64">
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-warning/15 px-4 py-2 text-xs font-medium text-warning">
            <WifiOff className="h-4 w-4" /> You’re offline. Changes will fail until you reconnect.
          </div>
        )}
        {!user.emailVerified && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-cyan/10 px-4 py-2 text-center text-xs text-ink">
            <MailWarning className="h-4 w-4 text-cyan" />
            <span>Verify your email to unlock posting and stories.</span>
            <button className="font-semibold text-cyan underline-offset-2 hover:underline disabled:opacity-50" disabled={resend.isPending} onClick={() => resend.mutate()}>
              {resend.isPending ? 'Sending…' : 'Resend link'}
            </button>
          </div>
        )}
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {/* Enter-only page transition (exit/"wait" transitions can stall on fast navigation and blank the page). */}
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="glass safe-bottom fixed inset-x-0 bottom-0 z-nav border-x-0 border-b-0 lg:hidden" aria-label="Primary">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {[
            { to: '/app', icon: Home, label: 'Home', end: true },
            { to: '/app/feed', icon: Newspaper, label: 'Feed' },
            null,
            { to: '/app/challenges', icon: Trophy, label: 'Challenge' },
            { to: `/app/u/${user.username}`, icon: User, label: 'Profile' },
          ].map((t, i) =>
            t ? (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-1 text-2xs font-medium transition-colors', isActive ? 'text-volt-ink' : 'text-muted')}>
                <t.icon className="h-5 w-5" />
                {t.label}
              </NavLink>
            ) : (
              <div key={i} className="flex justify-center">
                <Link to="/app/log" aria-label="Log a workout" className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-volt text-volt-fg shadow-glow transition-transform active:scale-90">
                  <Plus className="h-7 w-7" strokeWidth={2.5} />
                </Link>
              </div>
            ),
          )}
        </div>
      </nav>

      {/* Mobile full menu */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
        <UserCard />
        <nav className="mt-3 grid gap-0.5" aria-label="All sections">
          {NAV.map((n) => (
            <NavItem key={n.to} {...n} onClick={() => setMenuOpen(false)} />
          ))}
          <div className="my-2 border-t" />
          {footerLinks(() => setMenuOpen(false))}
          <button onClick={() => logout.mutate()} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-surface-2">
            <LogOut className="h-5 w-5" /> Sign out
          </button>
        </nav>
      </Sheet>
    </div>
  );
}

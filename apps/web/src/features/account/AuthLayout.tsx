import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Flame, Trophy, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { Logo } from '@/components/ui/Logo';
import { Ring } from '@/components/ui/Ring';

const QUOTES = [
  { text: 'Down 8 kg, up 30 kg on my squat. The plan just fits my life.', who: 'Priya, Lean & Toned' },
  { text: 'I’ve never kept a streak this long. The daily challenge keeps me honest.', who: 'Marcus, 41-day streak' },
  { text: 'Finally, a fitness app that feels premium and actually adapts to me.', who: 'Noor, Glute-focused' },
];

/** Split-screen auth layout: animated brand panel (desktop) + form column. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const [q, setQ] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setQ((i) => (i + 1) % QUOTES.length), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden border-r bg-surface-1 p-10 lg:flex lg:flex-col">
        <div className="grid-bg absolute inset-0 opacity-70" />
        <div className="absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-volt/20 blur-[120px]" />
        <div className="absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-violet/25 blur-[120px]" />
        <Link to="/" className="relative" aria-label="FitForge home">
          <Logo size="lg" />
        </Link>
        <div className="relative flex flex-1 items-center justify-center">
          <div className="relative">
            <Ring value={0.78} size={280} stroke={18}>
              <span className="eyebrow">Weekly goal</span>
              <span className="num mt-1 text-5xl font-bold">4/5</span>
              <span className="text-sm text-muted">workouts</span>
            </Ring>
            <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity }} className="glass absolute -right-20 top-6 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold shadow-lift">
              <Flame className="h-4 w-4 text-warning" /> 12-day streak
            </motion.div>
            <motion.div animate={{ y: [0, 10, 0] }} transition={{ duration: 6, repeat: Infinity }} className="glass absolute -left-16 bottom-10 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold shadow-lift">
              <Trophy className="h-4 w-4 text-volt-ink" /> Bench PR 92.5 kg
            </motion.div>
            <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity }} className="glass absolute -bottom-6 right-0 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold shadow-lift">
              <Zap className="h-4 w-4 text-cyan" /> Level 7 · Iron Regular
            </motion.div>
          </div>
        </div>
        <div className="relative min-h-[96px]">
          <AnimatePresence mode="wait">
            <motion.figure key={q} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <blockquote className="font-display text-xl font-medium leading-snug">“{QUOTES[q].text}”</blockquote>
              <figcaption className="mt-2 text-sm text-muted">{QUOTES[q].who}</figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link to="/" className="mb-8 lg:hidden" aria-label="FitForge home">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <h1 className="text-3xl font-bold">{title}</h1>
            {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
          </motion.div>
        </div>
      </main>
    </div>
  );
}

export function useAuthConfig() {
  return useQuery({ queryKey: ['auth-config'], queryFn: async () => (await api.get<{ google: boolean; ai: boolean }>('/auth/config')).data, staleTime: Infinity });
}

export function GoogleButton({ label = 'Continue with Google' }: { label?: string }) {
  const { data } = useAuthConfig();
  if (!data?.google) return null;
  const base = import.meta.env.VITE_API_URL ?? '/api/v1';
  return (
    <>
      <a href={`${base}/auth/google`} className="flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-surface-2 text-sm font-semibold transition-colors hairline hover:bg-surface-3">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z" />
        </svg>
        {label}
      </a>
      <div className="my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-surface-3" /> or with email <span className="h-px flex-1 bg-surface-3" />
      </div>
    </>
  );
}

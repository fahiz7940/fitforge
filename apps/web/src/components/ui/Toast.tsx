import { AnimatePresence, motion } from 'framer-motion';
import { create } from 'zustand';
import { AlertTriangle, CheckCircle2, Info, X, Zap } from 'lucide-react';
import { cx } from '@/lib/format';

type Kind = 'success' | 'error' | 'info' | 'xp';
interface Toast {
  id: number;
  kind: Kind;
  title: string;
  body?: string;
}

const useToasts = create<{ items: Toast[]; push: (t: Omit<Toast, 'id'>) => void; dismiss: (id: number) => void }>((set) => ({
  items: [],
  push: (t) => {
    const id = Date.now() + Math.random();
    set((s) => ({ items: [...s.items.slice(-3), { ...t, id }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), t.kind === 'error' ? 6000 : 4000);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}));

export const toast = {
  success: (title: string, body?: string) => useToasts.getState().push({ kind: 'success', title, body }),
  error: (title: string, body?: string) => useToasts.getState().push({ kind: 'error', title, body }),
  info: (title: string, body?: string) => useToasts.getState().push({ kind: 'info', title, body }),
  xp: (title: string, body?: string) => useToasts.getState().push({ kind: 'xp', title, body }),
};

const ICON = { success: CheckCircle2, error: AlertTriangle, info: Info, xp: Zap };
const TONE = { success: 'text-success', error: 'text-danger', info: 'text-cyan', xp: 'text-volt-ink' };

export function Toaster() {
  const { items, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-toast flex flex-col items-center gap-2 px-3 sm:bottom-6 sm:left-auto sm:right-6 sm:top-auto sm:items-end" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={cx('glass pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl p-3.5 shadow-lift', t.kind === 'xp' && 'shadow-glow')}
              role={t.kind === 'error' ? 'alert' : 'status'}
            >
              <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', TONE[t.kind])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="mt-0.5 text-xs text-muted">{t.body}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="rounded p-1 text-muted hover:text-ink" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

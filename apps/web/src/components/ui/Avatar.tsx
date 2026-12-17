import { cx } from '@/lib/format';

const GRADS = [
  'from-volt to-cyan',
  'from-cyan to-violet',
  'from-violet to-danger',
  'from-warning to-volt',
  'from-success to-cyan',
  'from-danger to-warning',
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

const SIZES = { xs: 'h-6 w-6 text-2xs', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-24 w-24 text-3xl', '2xl': 'h-32 w-32 text-4xl' };

/** Avatar with a deterministic gradient + initials fallback, and optional story ring. */
export function Avatar({ src, name, size = 'md', ring, className }: { src?: string | null; name: string; size?: keyof typeof SIZES; ring?: 'unseen' | 'seen' | null; className?: string }) {
  const initials = name.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
  const inner = src ? (
    <img src={src} alt="" loading="lazy" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" />
  ) : (
    <span className={cx('flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br font-display font-bold text-[rgb(7,8,10)]', GRADS[hash(name) % GRADS.length])}>{initials}</span>
  );
  if (!ring) return <span className={cx('inline-block shrink-0 rounded-full', SIZES[size], className)} role="img" aria-label={name}>{inner}</span>;
  return (
    <span className={cx('inline-block shrink-0 rounded-full p-[2.5px]', ring === 'unseen' ? 'bg-grad-volt' : 'bg-surface-3', SIZES[size], className)} role="img" aria-label={name}>
      <span className="block h-full w-full rounded-full bg-bg p-[2px]">{inner}</span>
    </span>
  );
}

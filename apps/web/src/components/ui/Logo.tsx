import { useId } from 'react';
import { cx } from '@/lib/format';

/** FitForge wordmark: a forged "spark" glyph plus a two-tone wordmark. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--volt))" />
          <stop offset="1" stopColor="rgb(var(--cyan))" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={'url(#'+gradient+')'} />
      <path d="M36 10 18 36h12l-4 18 20-28H34l2-16Z" fill="rgb(var(--volt-fg))" />
    </svg>
  );
}

export function Logo({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const mark = size === 'lg' ? 'h-10 w-10' : size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const text = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-lg' : 'text-xl';
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={mark} />
      <span className={cx('font-display font-bold tracking-tight', text)}>
        Fit<span className="text-volt-ink">Forge</span>
      </span>
    </span>
  );
}

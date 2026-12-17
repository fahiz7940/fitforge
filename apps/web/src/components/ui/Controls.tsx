import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cx } from '@/lib/format';
import { haptic } from '@/lib/fx';

/** Segmented control / tabs with an animated active pill. */
export function Segmented<T extends string>({ value, onChange, options, className, id = 'seg', size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string; id?: string; size?: 'sm' | 'md' }) {
  return (
    <div role="tablist" className={cx('inline-flex rounded-xl bg-surface-2 p-1 hairline', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => {
              haptic(6);
              onChange(o.value);
            }}
            className={cx('relative flex-1 rounded-lg font-semibold transition-colors', size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm', active ? 'text-volt-fg' : 'text-muted hover:text-ink')}
          >
            {active && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-lg bg-volt" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative z-10 whitespace-nowrap">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors duration-base', checked ? 'bg-volt' : 'bg-surface-3')}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cx('absolute top-1 h-5 w-5 rounded-full shadow', checked ? 'right-1 bg-[rgb(7,8,10)]' : 'left-1 bg-white')} />
      </button>
    </label>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        haptic(6);
        onClick?.();
      }}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-all duration-base active:scale-95',
        active ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-2 text-ink hairline hover:bg-surface-3',
        className,
      )}
    >
      {active && <Check className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

/** Big selectable card used in onboarding. */
export function ChoiceCard({ selected, onClick, title, body, icon, meta }: { selected: boolean; onClick: () => void; title: string; body?: string; icon?: ReactNode; meta?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => {
        haptic(8);
        onClick();
      }}
      className={cx(
        'group relative flex h-full w-full flex-col items-start rounded-xl p-4 text-left transition-all duration-base ease-out active:scale-[0.98]',
        selected ? 'bg-volt/10 shadow-glow ring-2 ring-volt' : 'bg-surface-1 hairline hover:bg-surface-2',
      )}
    >
      {selected && (
        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-volt text-volt-fg">
          <Check className="h-3.5 w-3.5" />
        </span>
      )}
      {icon && <span className="mb-3 text-3xl">{icon}</span>}
      <span className="pr-6 font-display text-base font-semibold">{title}</span>
      {body && <span className="mt-1 text-sm text-muted">{body}</span>}
      {meta && <span className="mt-3 font-mono text-2xs uppercase tracking-wider text-volt-ink">{meta}</span>}
    </button>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className="eyebrow truncate">{label}</p>
      <p className="num mt-1 text-2xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-muted">{sub}</p>}
    </div>
  );
}

import { passwordStrength } from '@fitforge/shared';
import { cx } from '@/lib/format';

const LABELS = ['Too weak', 'Weak', 'Okay', 'Strong', 'Excellent'];
const COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-volt', 'bg-success'];

/** 4-segment password strength meter with an accessible live label. */
export function PasswordStrength({ value }: { value: string }) {
  const score = value ? passwordStrength(value) : 0;
  const filled = value ? Math.max(1, score) : 0;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
            <div className={cx('h-full rounded-full transition-all duration-slow ease-out', COLORS[score])} style={{ width: i < filled ? '100%' : '0%' }} />
          </div>
        ))}
      </div>
      {value && (
        <p className="mt-1.5 text-xs text-muted">
          Strength: <span className="font-medium text-ink">{LABELS[score]}</span>
        </p>
      )}
    </div>
  );
}

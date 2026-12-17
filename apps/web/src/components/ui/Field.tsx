import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { cx } from '@/lib/format';

const base =
  'w-full rounded-lg bg-surface-2 px-4 text-sm text-ink placeholder:text-muted/70 transition-all duration-base ease-out hairline ' +
  'focus:outline-none focus:ring-2 focus:ring-volt/60 focus:bg-surface-1 disabled:opacity-60';

interface FieldShell {
  label?: string;
  hint?: ReactNode;
  error?: string;
  right?: ReactNode;
  left?: ReactNode;
}

export function FieldWrap({ id, label, hint, error, children }: { id: string; label?: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 flex items-center gap-1 text-xs text-danger">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden /> {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldShell>(function Input(
  { label, hint, error, right, left, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrap id={fid} label={label} hint={hint} error={error}>
      <div className="relative">
        {left && <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted">{left}</div>}
        <input
          ref={ref}
          id={fid}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${fid}-err` : undefined}
          className={cx(base, 'h-12', left && 'pl-10', right && 'pr-12', error && 'ring-2 ring-danger/50', className)}
          {...rest}
        />
        {right && <div className="absolute inset-y-0 right-2 flex items-center">{right}</div>}
      </div>
    </FieldWrap>
  );
});

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldShell>(function PasswordInput(props, ref) {
  const [show, setShow] = useState(false);
  return (
    <Input
      ref={ref}
      type={show ? 'text' : 'password'}
      right={
        <button type="button" onClick={() => setShow((s) => !s)} className="rounded-md p-2 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      }
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldShell>(function Textarea(
  { label, hint, error, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrap id={fid} label={label} hint={hint} error={error}>
      <textarea ref={ref} id={fid} aria-invalid={Boolean(error) || undefined} className={cx(base, 'min-h-[96px] resize-y py-3', className)} {...rest} />
    </FieldWrap>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & FieldShell & { options: { value: string; label: string }[] }>(
  function Select({ label, hint, error, options, className, id, ...rest }, ref) {
    const auto = useId();
    const fid = id ?? auto;
    return (
      <FieldWrap id={fid} label={label} hint={hint} error={error}>
        <select ref={ref} id={fid} className={cx(base, 'h-12 appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2398A2B3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FieldWrap>
    );
  },
);

import { useEffect, useState } from 'react';

/** Live HH:MM:SS countdown to a target time. */
export function Countdown({ to, className }: { to: string | Date; className?: string }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, target - now);
  const h = Math.floor(left / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <span className={className} aria-label={`${h} hours ${m} minutes left`}>
      {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  );
}

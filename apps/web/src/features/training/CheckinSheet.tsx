import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx, lbToKg } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';

const DIFF = [
  { v: 'too_easy', l: 'Too easy', e: '😴' },
  { v: 'right', l: 'Just right', e: '💪' },
  { v: 'too_hard', l: 'Too hard', e: '🥵' },
] as const;

/** Weekly auto-adjust: weight trend + perceived difficulty → calories and volume tweaks. */
export function CheckinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const units = useAuth((s) => s.user?.settings.units ?? 'metric');
  const [weight, setWeight] = useState('');
  const [difficulty, setDifficulty] = useState<(typeof DIFF)[number]['v']>('right');
  const [adherence, setAdherence] = useState(80);
  const [energy, setEnergy] = useState(3);
  const [result, setResult] = useState<string[] | null>(null);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async () =>
      (await api.post<{ changes: string[] }>('/plans/checkin', {
        weightKg: weight ? (units === 'imperial' ? lbToKg(Number(weight)) : Number(weight)) : undefined,
        difficulty,
        adherence,
        energy,
      })).data,
    onSuccess: (d) => {
      setResult(d.changes);
      qc.invalidateQueries({ queryKey: ['plans'] });
      qc.invalidateQueries({ queryKey: ['metrics'] });
    },
    onError: (e) => toast.error('Check-in failed', apiError(e).message),
  });
  const close = () => {
    setResult(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Weekly check-in" footer={result ? <Button block onClick={close}>Done</Button> : <Button block loading={m.isPending} onClick={() => m.mutate()}>Adjust my plan</Button>}>
      {result ? (
        <div>
          <CheckCircle2 className="h-10 w-10 text-success" />
          <p className="mt-3 font-semibold">Plan updated</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">{result.map((c) => <li key={c}>→ {c}</li>)}</ul>
        </div>
      ) : (
        <div className="space-y-6">
          <Input label={`Today’s weight (${units === 'imperial' ? 'lb' : 'kg'}), optional`} type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={units === 'imperial' ? '170' : '77.5'} />
          <div>
            <p className="mb-2 text-sm font-semibold">How did training feel?</p>
            <div className="grid grid-cols-3 gap-2">
              {DIFF.map((d) => (
                <button key={d.v} onClick={() => setDifficulty(d.v)} aria-pressed={difficulty === d.v} className={cx('rounded-xl p-3 text-center text-sm font-medium transition-all', difficulty === d.v ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-2 hairline')}>
                  <span className="block text-2xl">{d.e}</span>{d.l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 flex justify-between text-sm font-semibold"><span>Plan adherence</span><span className="num text-volt-ink">{adherence}%</span></p>
            <input type="range" min={0} max={100} step={5} value={adherence} onChange={(e) => setAdherence(Number(e.target.value))} className="w-full accent-[rgb(var(--volt))]" aria-label="Adherence" />
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Energy levels</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setEnergy(n)} aria-pressed={energy === n} className={cx('h-11 flex-1 rounded-lg text-lg transition-all', energy === n ? 'bg-volt text-volt-fg' : 'bg-surface-2 hairline')}>
                  {['🪫', '😮‍💨', '🙂', '⚡', '🚀'][n - 1]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}

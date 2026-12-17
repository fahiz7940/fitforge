import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bot, ClipboardCheck, RefreshCcw, ShieldAlert, Sparkles } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useActivePlans } from '@/lib/queries';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { CheckinSheet } from './CheckinSheet';
import { MealPlanView } from './MealPlanView';
import { WorkoutPlanView } from './WorkoutPlanView';

export default function PlansPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'workout' | 'meal'>((params.get('tab') as 'meal') === 'meal' ? 'meal' : 'workout');
  const [checkin, setCheckin] = useState(false);
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useActivePlans();
  const welcome = params.get('welcome') === '1';

  const regen = useMutation({
    mutationFn: (kinds: ('workout' | 'meal')[]) => api.post('/plans/generate', { kinds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plans'] });
      toast.success('Fresh plan generated');
    },
    onError: (e) => toast.error('Couldn’t regenerate', apiError(e).message),
  });

  const plan = tab === 'workout' ? data?.workout : data?.meal;

  return (
    <div>
      <PageHeader
        eyebrow="Your plan"
        title={plan?.data.name ?? 'My Plan'}
        subtitle={plan?.data.overview}
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<ClipboardCheck className="h-4 w-4" />} onClick={() => setCheckin(true)} disabled={!data?.workout && !data?.meal}>
              Weekly check-in
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<RefreshCcw className="h-4 w-4" />} loading={regen.isPending} onClick={() => regen.mutate([tab])}>
              Regenerate
            </Button>
          </>
        }
      />

      {welcome && (
        <div className="card relative mb-6 overflow-hidden p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-volt/25 blur-3xl" />
          <div className="relative flex flex-wrap items-center gap-4">
            <Sparkles className="h-8 w-8 text-volt-ink" />
            <div className="flex-1">
              <p className="font-semibold">Your plan is ready! 🎉</p>
              <p className="text-sm text-muted">Tap any exercise for cues and swaps. Log sessions from the + button. Every set earns XP.</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setParams({})}>Got it</Button>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented id="plan-tab" value={tab} onChange={setTab} options={[{ value: 'workout', label: '🏋️ Workout' }, { value: 'meal', label: '🥗 Meals' }]} />
        {plan && (
          <span className="flex items-center gap-1.5 text-xs text-muted">
            {plan.source === 'ai' ? <Bot className="h-4 w-4 text-cyan" /> : <Sparkles className="h-4 w-4 text-volt-ink" />}
            {plan.source === 'ai' ? 'AI-generated' : 'Built by the FitForge engine'} · v{plan.version}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-64" />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !plan ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title={`No ${tab} plan yet`}
          body="Generate a plan from your onboarding profile. It only takes a few seconds."
          action={<Button loading={regen.isPending} onClick={() => regen.mutate([tab])}>Generate {tab} plan</Button>}
        />
      ) : tab === 'workout' && data?.workout ? (
        <WorkoutPlanView plan={data.workout} />
      ) : data?.meal ? (
        <MealPlanView plan={data.meal} />
      ) : null}

      {plan && (
        <p className="mt-8 flex items-start gap-2 text-xs text-muted">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> {plan.disclaimers[0]}
        </p>
      )}
      <CheckinSheet open={checkin} onClose={() => setCheckin(false)} />
    </div>
  );
}

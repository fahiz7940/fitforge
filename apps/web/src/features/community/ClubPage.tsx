import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Crown, Users, Zap } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { compact, cx } from '@/lib/format';
import type { Author, LeaderRow } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import type { Club } from './ClubsPage';

export default function ClubPage() {
  const { slug = '' } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['club', slug],
    queryFn: async () => (await api.get<{ club: Club; leaderboard: LeaderRow[]; totalWeeklyXp: number; members: Author[] }>(`/clubs/${slug}`)).data,
  });
  const join = useMutation({
    mutationFn: (on: boolean) => (on ? api.post(`/clubs/${data!.club._id}/join`) : api.delete(`/clubs/${data!.club._id}/join`)),
    onSuccess: (_r, on) => {
      toast.success(on ? 'Welcome to the club! 🎉' : 'You left the club');
      qc.invalidateQueries({ queryKey: ['club', slug] });
      qc.invalidateQueries({ queryKey: ['clubs'] });
    },
    onError: (e) => toast.error('Couldn’t update', apiError(e).message),
  });
  if (isLoading) return <div className="space-y-4"><Skeleton className="h-44" /><Skeleton className="h-72" /></div>;
  if ((error as { response?: { status?: number } })?.response?.status === 404) return <EmptyState title="Club not found" action={<Link to="/app/clubs"><Button>All clubs</Button></Link>} />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const { club, leaderboard, totalWeeklyXp, members } = data;
  return (
    <div>
      <Link to="/app/clubs" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> All clubs</Link>
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-cyan/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-2 text-5xl">{club.emoji}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold">{club.name}</h1>
            <p className="mt-1 text-muted">{club.description}</p>
            <p className="mt-2 flex items-center gap-3 text-sm text-muted"><span className="flex items-center gap-1"><Users className="h-4 w-4" />{club.memberCount} members</span>{club.tags.map((t) => <span key={t}>#{t}</span>)}</p>
          </div>
          {club.myRole === 'owner' ? <span className="rounded-full bg-volt/15 px-3 py-1.5 text-sm font-semibold text-volt-ink">You own this club</span> : (
            <Button variant={club.myRole ? 'secondary' : 'primary'} loading={join.isPending} onClick={() => join.mutate(!club.myRole)}>{club.myRole ? 'Leave club' : 'Join club'}</Button>
          )}
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Zap className="h-5 w-5 text-volt-ink" /> Weekly XP race</h2>
            <span className="num text-sm text-muted">Club total {compact(totalWeeklyXp)} XP</span>
          </div>
          {!leaderboard.length ? <p className="py-8 text-center text-sm text-muted">No XP earned this week yet. Log a workout to take the lead!</p> : (
            <ol className="space-y-1.5">
              {leaderboard.map((r) => (
                <li key={r.user._id} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-surface-2">
                  <span className={cx('num flex w-7 justify-center font-bold', r.rank <= 3 ? 'text-warning' : 'text-muted')}>{r.rank === 1 ? <Crown className="h-5 w-5" /> : r.rank}</span>
                  <Avatar src={r.user.avatarUrl} name={r.user.name} size="sm" />
                  <Link to={`/app/u/${r.user.username}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{r.user.name}</Link>
                  <span className="num font-semibold text-volt-ink">{r.xp} XP</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">Members</h2>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-4">
            {members.map((m) => (
              <Link key={m._id} to={`/app/u/${m.username}`} className="flex flex-col items-center gap-1 text-center">
                <Avatar src={m.avatarUrl} name={m.name} size="md" />
                <span className="w-full truncate text-2xs">{m.username}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

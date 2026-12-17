import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AtSign, Award, Bell, Heart, MessageCircle, Sparkles, Trophy, UserPlus, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { cx, timeAgo } from '@/lib/format';
import { useCursorList, useInView } from '@/lib/hooks';
import type { Author, Notification } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';

const ICON: Record<string, { icon: typeof Bell; color: string }> = {
  like: { icon: Heart, color: 'text-danger' },
  comment: { icon: MessageCircle, color: 'text-cyan' },
  reply: { icon: MessageCircle, color: 'text-cyan' },
  follow: { icon: UserPlus, color: 'text-volt-ink' },
  follow_request: { icon: UserPlus, color: 'text-warning' },
  mention: { icon: AtSign, color: 'text-violet' },
  challenge: { icon: Trophy, color: 'text-volt-ink' },
  badge: { icon: Award, color: 'text-warning' },
  pr: { icon: Trophy, color: 'text-volt-ink' },
  level: { icon: Zap, color: 'text-volt-ink' },
  recap: { icon: Sparkles, color: 'text-cyan' },
  system: { icon: Bell, color: 'text-muted' },
};

function FollowRequests() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['follow-requests'], queryFn: async () => (await api.get<{ items: { _id: string; user: Author }[] }>('/users/me/follow-requests')).data.items });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'reject' }) => api.post(`/users/me/follow-requests/${id}/${action}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['follow-requests'] }),
  });
  if (!data?.length) return null;
  return (
    <section className="card mb-5 p-4">
      <p className="eyebrow mb-3">Follow requests</p>
      <ul className="space-y-3">
        {data.map((r) => (
          <li key={r._id} className="flex items-center gap-3">
            <Avatar src={r.user.avatarUrl} name={r.user.name} size="md" />
            <Link to={`/app/u/${r.user.username}`} className="min-w-0 flex-1 truncate text-sm font-semibold">{r.user.username}</Link>
            <Button size="sm" onClick={() => act.mutate({ id: r._id, action: 'accept' })}>Accept</Button>
            <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: r._id, action: 'reject' })}>Decline</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function NotificationsPage() {
  const qc = useQueryClient();
  const list = useCursorList<Notification>(['notifications', 'list'], '/notifications');
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const sentinel = useInView<HTMLDivElement>(() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage(), list.hasNextPage);
  const markAll = useMutation({
    mutationFn: () => api.post('/notifications/read', {}),
    onSuccess: () => qc.setQueryData(['notifications', 'unread'], 0),
  });
  // Mark as read shortly after opening the page.
  useEffect(() => {
    const t = setTimeout(() => markAll.mutate(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Activity" title="Notifications" actions={<Button size="sm" variant="ghost" onClick={() => markAll.mutate()}>Mark all read</Button>} />
      <FollowRequests />
      {list.isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="No notifications yet" body="Likes, comments, follows, PRs and badges will show up here." />
      ) : (
        <ul className="card divide-y overflow-hidden">
          {items.map((n) => {
            const meta = ICON[n.type] ?? ICON.system;
            const target = n.post ? `/app/p/${n.post._id}` : n.actor ? `/app/u/${n.actor.username}` : n.type === 'challenge' ? '/app/challenges' : '/app';
            return (
              <li key={n._id}>
                <Link to={target} className={cx('flex items-center gap-3 p-4 transition-colors hover:bg-surface-2', !n.readAt && 'bg-volt/[0.04]')}>
                  <div className="relative">
                    {n.actor ? <Avatar src={n.actor.avatarUrl} name={n.actor.name} size="md" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2"><meta.icon className={cx('h-5 w-5', meta.color)} /></span>}
                    {n.actor && <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-surface-1 ring-2 ring-surface-1"><meta.icon className={cx('h-3 w-3', meta.color)} /></span>}
                  </div>
                  <p className="min-w-0 flex-1 text-sm">
                    {n.actor && <span className="font-semibold">{n.actor.username} </span>}
                    {n.text} <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
                  </p>
                  {n.post?.thumb && <img src={n.post.thumb} alt="" className="h-11 w-11 shrink-0 rounded-md object-cover" />}
                  {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-volt" aria-label="Unread" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div ref={sentinel} className="flex justify-center py-6">{list.isFetchingNextPage && <Spinner />}</div>
    </div>
  );
}

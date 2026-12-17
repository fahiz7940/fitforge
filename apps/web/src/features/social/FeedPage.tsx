import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Compass, ImagePlus, Newspaper, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCursorList, useInView } from '@/lib/hooks';
import type { Author, Post } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';
import { Composer } from './Composer';
import { FollowButton } from './FollowButton';
import { PostCard } from './PostCard';
import { StoryTray } from './Stories';

export function PostSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 p-3.5"><Skeleton className="h-10 w-10 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-20" /></div></div>
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2 p-4"><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-3/4" /></div>
    </div>
  );
}

function Suggested() {
  const { data } = useQuery({ queryKey: ['suggested'], queryFn: async () => (await api.get<{ items: (Author & { reason: string })[] }>('/users/suggested')).data.items });
  if (!data?.length) return null;
  return (
    <aside className="card p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><UserPlus className="h-4 w-4 text-volt-ink" /> Suggested for you</p>
      <ul className="space-y-3">
        {data.slice(0, 6).map((u) => (
          <li key={u._id} className="flex items-center gap-3">
            <Link to={`/app/u/${u.username}`}><Avatar src={u.avatarUrl} name={u.name} size="sm" /></Link>
            <div className="min-w-0 flex-1">
              <Link to={`/app/u/${u.username}`} className="block truncate text-sm font-semibold hover:underline">{u.username}</Link>
              <p className="truncate text-xs text-muted">{u.reason}</p>
            </div>
            <FollowButton userId={u._id} initial={null} size="sm" />
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default function FeedPage() {
  const me = useAuth((s) => s.user)!;
  const [tab, setTab] = useState<'following' | 'foryou'>('following');
  const [compose, setCompose] = useState(false);
  const qc = useQueryClient();
  const feed = useCursorList<Post>(['feed', tab], '/posts/feed', { tab });
  const sentinel = useInView<HTMLDivElement>(() => feed.hasNextPage && !feed.isFetchingNextPage && feed.fetchNextPage(), feed.hasNextPage);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="mx-auto w-full max-w-xl">
        <StoryTray />
        <button onClick={() => setCompose(true)} className="card mb-5 flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-surface-2">
          <Avatar src={me.avatarUrl} name={me.name} size="md" />
          <span className="flex-1 text-sm text-muted">Share a lift, a meal or a milestone…</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-volt text-volt-fg"><ImagePlus className="h-5 w-5" /></span>
        </button>
        <Segmented id="feedtab" value={tab} onChange={setTab} className="mb-5 w-full" options={[{ value: 'following', label: 'Following' }, { value: 'foryou', label: 'For you' }]} />

        {feed.isLoading ? (
          <div className="space-y-5"><PostSkeleton /><PostSkeleton /></div>
        ) : feed.error ? (
          <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
        ) : !items.length ? (
          tab === 'following' ? (
            <EmptyState icon={<Newspaper className="h-6 w-6" />} title="Your feed is quiet" body="Follow people to fill it up, or check out what everyone’s posting right now." action={<div className="flex gap-2"><Button onClick={() => setTab('foryou')}>See For you</Button><Link to="/app/explore"><Button variant="secondary" leftIcon={<Compass className="h-4 w-4" />}>Explore</Button></Link></div>} />
          ) : (
            <EmptyState icon={<ImagePlus className="h-6 w-6" />} title="No posts yet" body="Be the first to share something with the community." action={<Button onClick={() => setCompose(true)}>Create a post</Button>} />
          )
        ) : (
          <div className="space-y-5">
            {items.map((p) => <PostCard key={p._id} post={p} onDeleted={() => qc.invalidateQueries({ queryKey: ['feed'] })} />)}
            <div ref={sentinel} className="flex justify-center py-6">
              {feed.isFetchingNextPage ? <Spinner /> : !feed.hasNextPage && <p className="text-sm text-muted">You’re all caught up ✨</p>}
            </div>
          </div>
        )}
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-8 space-y-4">
          <Suggested />
          <p className="px-2 text-xs text-muted">Tip: double-tap a photo to like it.</p>
        </div>
      </div>
      <Composer open={compose} onClose={() => setCompose(false)} />
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Hash, Search, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import type { Author, Post } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Field';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { FollowButton } from './FollowButton';
import { PostGrid } from './PostGrid';

export default function ExplorePage() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 250);
  const explore = useQuery({ queryKey: ['explore'], queryFn: async () => (await api.get<{ trending: { tag: string; count: number }[]; posts: Post[] }>('/explore')).data });
  const suggested = useQuery({ queryKey: ['suggested'], queryFn: async () => (await api.get<{ items: (Author & { reason: string })[] }>('/users/suggested')).data.items });
  const people = useQuery({ queryKey: ['search-users', dq], queryFn: async () => (await api.get<{ items: Author[] }>('/users/search', { params: { q: dq } })).data.items, enabled: dq.length > 0 && !dq.startsWith('#') });
  const tags = useQuery({ queryKey: ['search-tags', dq], queryFn: async () => (await api.get<{ items: { tag: string; count: number }[] }>('/explore/tags', { params: { q: dq } })).data.items, enabled: dq.length > 0 });

  return (
    <div>
      <PageHeader eyebrow="Discover" title="Explore" subtitle="Trending lifts, people chasing your goal and the hottest hashtags." />
      <Input placeholder="Search people or #hashtags" value={q} onChange={(e) => setQ(e.target.value)} left={<Search className="h-4 w-4" />} aria-label="Search" />

      {dq ? (
        <div className="card mt-4 divide-y">
          {(tags.data ?? []).map((t) => (
            <Link key={t.tag} to={`/app/explore/tags/${encodeURIComponent(t.tag)}`} className="flex items-center gap-3 p-3.5 hover:bg-surface-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2"><Hash className="h-5 w-5 text-cyan" /></span>
              <div><p className="text-sm font-semibold">#{t.tag}</p><p className="text-xs text-muted">{t.count} posts</p></div>
            </Link>
          ))}
          {(people.data ?? []).map((u) => (
            <Link key={u._id} to={`/app/u/${u.username}`} className="flex items-center gap-3 p-3.5 hover:bg-surface-2">
              <Avatar src={u.avatarUrl} name={u.name} size="md" />
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{u.name}</p><p className="truncate text-xs text-muted">@{u.username}</p></div>
            </Link>
          ))}
          {!people.isFetching && !tags.isFetching && !(people.data?.length || tags.data?.length) && <p className="p-6 text-center text-sm text-muted">No results for “{dq}”</p>}
        </div>
      ) : (
        <>
          <section className="mt-6">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><TrendingUp className="h-5 w-5 text-volt-ink" /> Trending this week</h2>
            {explore.isLoading ? <Skeleton className="h-10" /> : explore.data?.trending.length ? (
              <div className="flex flex-wrap gap-2">
                {explore.data.trending.map((t, i) => (
                  <Link key={t.tag} to={`/app/explore/tags/${encodeURIComponent(t.tag)}`} className="rounded-full bg-surface-1 px-4 py-2 text-sm font-medium hairline transition-colors hover:bg-surface-2">
                    <span className="num mr-1.5 text-muted">{i + 1}</span>#{t.tag} <span className="ml-1 text-xs text-muted">{t.count}</span>
                  </Link>
                ))}
              </div>
            ) : <p className="text-sm text-muted">No trending tags yet. Start one with your next post!</p>}
          </section>

          {!!suggested.data?.length && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">People to follow</h2>
              <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:px-0">
                {suggested.data.map((u) => (
                  <div key={u._id} className="card flex w-40 shrink-0 flex-col items-center p-4 text-center">
                    <Link to={`/app/u/${u.username}`}><Avatar src={u.avatarUrl} name={u.name} size="lg" /></Link>
                    <Link to={`/app/u/${u.username}`} className="mt-2 w-full truncate text-sm font-semibold hover:underline">{u.name}</Link>
                    <p className="w-full truncate text-xs text-muted">{u.reason}</p>
                    <div className="mt-3"><FollowButton userId={u._id} initial={null} size="sm" /></div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold">Top posts</h2>
            {explore.error ? <ErrorState error={explore.error} onRetry={() => explore.refetch()} /> : !explore.isLoading && !explore.data?.posts.length ? (
              <EmptyState title="Nothing here yet" body="Popular posts from the last 30 days will appear here." />
            ) : <PostGrid posts={explore.data?.posts ?? []} loading={explore.isLoading} />}
          </section>
        </>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Flame, Grid3X3, Lock, Medal, MoreHorizontal, Settings, Trophy, UserX, VolumeX } from 'lucide-react';
import { GOAL_PHYSIQUES, levelTitle } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { compact, cx } from '@/lib/format';
import { useCursorList, useInView } from '@/lib/hooks';
import type { Author, Badge, Post } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { FollowButton } from './FollowButton';
import { ReportSheet } from './PostCard';
import { PostGrid } from './PostGrid';

interface ProfileData {
  user: Author & {
    bio: string;
    isPrivate: boolean;
    xp: number;
    level: number;
    streak: { current: number; longest: number };
    stats: { workouts: number; posts: number; followers: number; following: number; prs: number; challengesCompleted: number };
    goalPhysique: string;
    createdAt: string;
  };
  isMe: boolean;
  canView: boolean;
  relationship: { following: 'active' | 'pending' | null; followsYou: boolean; blocked: boolean; muted: boolean };
  badges: Badge[];
}

function FollowList({ username, list, open, onClose }: { username: string; list: 'followers' | 'following'; open: boolean; onClose: () => void }) {
  const q = useCursorList<Author & { viewerFollowing: 'active' | 'pending' | null }>(['follows', username, list], `/users/${username}/${list}`, {}, open);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Sheet open={open} onClose={onClose} title={list === 'followers' ? 'Followers' : 'Following'} size="sm">
      {q.isLoading ? <Spinner /> : !items.length ? <p className="py-6 text-center text-sm text-muted">Nobody here yet.</p> : (
        <ul className="space-y-3">
          {items.map((u) => (
            <li key={u._id} className="flex items-center gap-3">
              <Link to={`/app/u/${u.username}`} onClick={onClose}><Avatar src={u.avatarUrl} name={u.name} size="md" /></Link>
              <Link to={`/app/u/${u.username}`} onClick={onClose} className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{u.name}</p>
                <p className="truncate text-xs text-muted">@{u.username}</p>
              </Link>
            </li>
          ))}
          {q.hasNextPage && <Button variant="ghost" block onClick={() => q.fetchNextPage()} loading={q.isFetchingNextPage}>Load more</Button>}
        </ul>
      )}
    </Sheet>
  );
}

export default function ProfilePage() {
  const { username = '' } = useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'posts' | 'saved' | 'badges'>('posts');
  const [list, setList] = useState<'followers' | 'following' | null>(null);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const profile = useQuery({ queryKey: ['profile', username], queryFn: async () => (await api.get<ProfileData>(`/users/${username}`)).data });
  const isMe = profile.data?.isMe;
  const posts = useCursorList<Post>(['profile-posts', username], `/users/${username}/posts`, {}, Boolean(profile.data?.canView));
  const saved = useCursorList<Post>(['saved'], '/users/me/saved', {}, Boolean(isMe) && tab === 'saved');
  const active = tab === 'saved' ? saved : posts;
  const sentinel = useInView<HTMLDivElement>(() => active.hasNextPage && !active.isFetchingNextPage && active.fetchNextPage(), active.hasNextPage);

  const relation = useMutation({
    mutationFn: ({ kind, on }: { kind: 'block' | 'mute'; on: boolean }) => (on ? api.post(`/users/${profile.data!.user._id}/${kind}`) : api.delete(`/users/${profile.data!.user._id}/${kind}`)),
    onSuccess: (_r, v) => {
      toast.success(`${v.on ? '' : 'Un'}${v.kind === 'block' ? 'blocked' : 'muted'} @${username}`);
      setMenu(false);
      qc.invalidateQueries({ queryKey: ['profile', username] });
      qc.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (e) => toast.error('Couldn’t update', apiError(e).message),
  });

  if (profile.isLoading)
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-6"><Skeleton className="h-28 w-28 rounded-full" /><div className="flex-1 space-y-3"><Skeleton className="h-6 w-40" /><Skeleton className="h-4 w-64" /></div></div>
        <Skeleton className="h-64" />
      </div>
    );
  if ((profile.error as { response?: { status?: number } })?.response?.status === 404) return <EmptyState title="User not found" body={`There’s no one called @${username} here.`} />;
  if (profile.error || !profile.data) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;

  const { user, relationship, badges, canView } = profile.data;
  const goal = GOAL_PHYSIQUES.find((g) => g.id === user.goalPhysique);
  const postItems = active.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <section className="card relative overflow-hidden p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative self-start">
            <Avatar src={user.avatarUrl} name={user.name} size="2xl" className="ring-4 ring-volt/30" />
            <span className="num absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-volt px-2.5 py-0.5 text-xs font-bold text-volt-fg">LV {user.level}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="truncate text-2xl font-bold">{user.name}</h1>
              {user.isPrivate && <Lock className="h-4 w-4 text-muted" aria-label="Private account" />}
            </div>
            <p className="text-sm text-muted">@{user.username} · {levelTitle(user.level)}{relationship.followsYou && !isMe ? ' · Follows you' : ''}</p>
            {goal && <span className="mt-2 inline-block rounded-full bg-surface-2 px-3 py-1 text-xs font-medium">🎯 {goal.label}</span>}
            {user.bio && <p className="mt-3 max-w-xl whitespace-pre-line text-sm">{user.bio}</p>}
            <div className="mt-4 flex flex-wrap gap-5 text-sm">
              <span><strong className="num">{compact(user.stats.posts)}</strong> <span className="text-muted">posts</span></span>
              <button onClick={() => canView && setList('followers')} className="hover:underline"><strong className="num">{compact(user.stats.followers)}</strong> <span className="text-muted">followers</span></button>
              <button onClick={() => canView && setList('following')} className="hover:underline"><strong className="num">{compact(user.stats.following)}</strong> <span className="text-muted">following</span></button>
            </div>
          </div>
          <div className="flex gap-2 sm:self-start">
            {isMe ? (
              <Link to="/app/settings"><Button variant="secondary" leftIcon={<Settings className="h-4 w-4" />}>Edit profile</Button></Link>
            ) : relationship.blocked ? (
              <Button variant="secondary" onClick={() => relation.mutate({ kind: 'block', on: false })}>Unblock</Button>
            ) : (
              <FollowButton key={relationship.following ?? 'none'} userId={user._id} initial={relationship.following} onChange={() => qc.invalidateQueries({ queryKey: ['profile', username] })} />
            )}
            {!isMe && <Button variant="ghost" aria-label="More options" onClick={() => setMenu(true)}><MoreHorizontal className="h-5 w-5" /></Button>}
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [<Flame key="f" className="h-4 w-4 text-warning" />, user.streak.current, 'day streak'],
            [<Trophy key="t" className="h-4 w-4 text-volt-ink" />, user.stats.prs, 'PRs'],
            [<Medal key="m" className="h-4 w-4 text-cyan" />, user.stats.workouts, 'workouts'],
            [<span key="c">⚡</span>, user.stats.challengesCompleted, 'challenges'],
          ].map(([icon, v, l], i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
              {icon}
              <div><p className="num font-bold leading-none">{compact(v as number)}</p><p className="text-2xs text-muted">{l as string}</p></div>
            </div>
          ))}
        </div>
      </section>

      {!canView ? (
        <EmptyState className="mt-6" icon={<Lock className="h-6 w-6" />} title="This account is private" body="Follow to see their posts, progress and achievements." />
      ) : (
        <>
          <div className="my-6 flex justify-center">
            <Segmented
              id="ptab"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'posts', label: <span className="flex items-center gap-1.5"><Grid3X3 className="h-4 w-4" />Posts</span> },
                ...(isMe ? [{ value: 'saved' as const, label: <span className="flex items-center gap-1.5"><Bookmark className="h-4 w-4" />Saved</span> }] : []),
                { value: 'badges', label: <span className="flex items-center gap-1.5"><Medal className="h-4 w-4" />Badges</span> },
              ]}
            />
          </div>
          {tab === 'badges' ? (
            badges.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {badges.map((b) => (
                  <div key={b.key} className={cx('card flex flex-col items-center p-5 text-center', b.tier === 'gold' && 'ring-1 ring-warning/40', b.tier === 'legend' && 'shadow-glow')}>
                    <span className="text-4xl">{b.icon}</span>
                    <p className="mt-2 font-semibold">{b.name}</p>
                    <p className="text-xs text-muted">{b.description}</p>
                    <span className="mt-2 rounded-full bg-surface-2 px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider text-muted">{b.tier}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={<Medal className="h-6 w-6" />} title="No badges yet" body={isMe ? 'Log workouts, set PRs and complete challenges to unlock badges.' : 'Badges will show up here as they’re earned.'} />
          ) : active.error ? <ErrorState error={active.error} onRetry={() => active.refetch()} /> : !active.isLoading && !postItems.length ? (
            <EmptyState icon={tab === 'saved' ? <Bookmark className="h-6 w-6" /> : <Grid3X3 className="h-6 w-6" />} title={tab === 'saved' ? 'Nothing saved yet' : 'No posts yet'} body={tab === 'saved' ? 'Tap the bookmark on any post to save it here.' : isMe ? 'Share your first workout from the feed.' : 'When they post, you’ll see it here.'} />
          ) : (
            <>
              <PostGrid posts={postItems} loading={active.isLoading} />
              <div ref={sentinel} className="flex justify-center py-6">{active.isFetchingNextPage && <Spinner />}</div>
            </>
          )}
        </>
      )}

      {list && <FollowList username={username} list={list} open onClose={() => setList(null)} />}
      <Sheet open={menu} onClose={() => setMenu(false)} title={`@${user.username}`} size="sm">
        <div className="space-y-2">
          <Button variant="secondary" block leftIcon={<VolumeX className="h-4 w-4" />} onClick={() => relation.mutate({ kind: 'mute', on: !relationship.muted })}>{relationship.muted ? 'Unmute' : 'Mute'}</Button>
          <Button variant="danger" block leftIcon={<UserX className="h-4 w-4" />} onClick={() => (relationship.blocked || confirm(`Block @${user.username}? They won’t be able to see or find your content.`)) && relation.mutate({ kind: 'block', on: !relationship.blocked })}>{relationship.blocked ? 'Unblock' : 'Block'}</Button>
          <Button variant="ghost" block onClick={() => { setMenu(false); setReport(true); }}>Report account</Button>
        </div>
      </Sheet>
      <ReportSheet open={report} onClose={() => setReport(false)} targetType="user" targetId={user._id} />
    </div>
  );
}

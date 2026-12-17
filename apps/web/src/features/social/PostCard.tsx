import { memo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, ChevronLeft, ChevronRight, Flag, Heart, Link2, MessageCircle, MoreHorizontal, Send, Trash2, Trophy } from 'lucide-react';
import { REPORT_REASONS } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { compact, cx, timeAgo } from '@/lib/format';
import { haptic } from '@/lib/fx';
import type { Post } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { CommentsSheet } from './CommentsSheet';
import { RichText } from './RichText';

export function ReportSheet({ open, onClose, targetType, targetId }: { open: boolean; onClose: () => void; targetType: 'post' | 'comment' | 'user' | 'story'; targetId: string }) {
  const m = useMutation({
    mutationFn: (reason: string) => api.post('/reports', { targetType, targetId, reason }),
    onSuccess: () => {
      toast.success('Report sent', 'Thanks for keeping FitForge safe.');
      onClose();
    },
    onError: (e) => toast.error('Couldn’t report', apiError(e).message),
  });
  return (
    <Sheet open={open} onClose={onClose} title={`Report ${targetType}`} size="sm">
      <p className="mb-3 text-sm text-muted">Why are you reporting this? Reports are anonymous.</p>
      <div className="space-y-2">
        {REPORT_REASONS.map((r) => (
          <button key={r} disabled={m.isPending} onClick={() => m.mutate(r)} className="w-full rounded-lg bg-surface-2 p-3.5 text-left text-sm font-medium capitalize hairline hover:bg-surface-3">{r}</button>
        ))}
      </div>
    </Sheet>
  );
}

function Carousel({ post, onDoubleTap }: { post: Post; onDoubleTap: () => void }) {
  const [i, setI] = useState(0);
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const media = post.media;
  const tap = () => {
    const now = Date.now();
    if (now - last.current < 300) {
      setBurst((b) => b + 1);
      onDoubleTap();
    }
    last.current = now;
  };
  const m = media[i];
  const ratio = m?.w && m?.h ? Math.min(1.25, Math.max(0.8, m.h / m.w)) : 1.25;
  return (
    <div className="relative select-none overflow-hidden bg-surface-2" style={{ aspectRatio: `1 / ${ratio}` }} onClick={tap}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div key={i} className="absolute inset-0" initial={{ opacity: 0.4, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0.4, x: -30 }} transition={{ duration: 0.25 }}>
          {m.type === 'video' ? (
            <video src={m.url} className="h-full w-full object-cover" controls playsInline preload="metadata" />
          ) : (
            <img src={m.url} alt={post.caption ? post.caption.slice(0, 100) : `Post by ${post.author.name}`} className="h-full w-full object-cover" loading="lazy" draggable={false} />
          )}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {burst > 0 && (
          <motion.div key={burst} className="pointer-events-none absolute inset-0 flex items-center justify-center" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.2, 1, 1.1] }} transition={{ duration: 0.8 }} onAnimationComplete={() => setBurst(0)}>
            <Heart className="h-28 w-28 fill-white text-white drop-shadow-2xl" />
          </motion.div>
        )}
      </AnimatePresence>
      {media.length > 1 && (
        <>
          {i > 0 && <button aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); setI(i - 1); }} className="glass absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-1.5"><ChevronLeft className="h-4 w-4" /></button>}
          {i < media.length - 1 && <button aria-label="Next photo" onClick={(e) => { e.stopPropagation(); setI(i + 1); }} className="glass absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5"><ChevronRight className="h-4 w-4" /></button>}
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {media.map((_, k) => <span key={k} className={cx('h-1.5 rounded-full transition-all', k === i ? 'w-4 bg-white' : 'w-1.5 bg-white/50')} />)}
          </div>
        </>
      )}
    </div>
  );
}

export const PostCard = memo(function PostCard({ post, onDeleted }: { post: Post; onDeleted?: (id: string) => void }) {
  const me = useAuth((s) => s.user)!;
  const qc = useQueryClient();
  const [liked, setLiked] = useState(post.viewerLiked);
  const [likes, setLikes] = useState(post.likeCount);
  const [saved, setSaved] = useState(post.viewerSaved);
  const [comments, setComments] = useState(post.commentCount);
  const [showComments, setShowComments] = useState(false);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isMine = post.author._id === me.id;

  const like = useMutation({
    mutationFn: (next: boolean) => (next ? api.post(`/posts/${post._id}/like`) : api.delete(`/posts/${post._id}/like`)),
    onMutate: (next) => {
      setLiked(next);
      setLikes((n) => n + (next ? 1 : -1));
      haptic(10);
    },
    onSuccess: (r) => setLikes(r.data.likeCount),
    onError: (_e, next) => {
      setLiked(!next);
      setLikes((n) => n - (next ? 1 : -1));
      toast.error('Couldn’t update like');
    },
  });
  const save = useMutation({
    mutationFn: (next: boolean) => (next ? api.post(`/posts/${post._id}/save`) : api.delete(`/posts/${post._id}/save`)),
    onMutate: (next) => setSaved(next),
    onSuccess: (_r, next) => {
      qc.invalidateQueries({ queryKey: ['saved'] });
      if (next) toast.success('Saved to your collection');
    },
    onError: (_e, next) => setSaved(!next),
  });
  const del = useMutation({
    mutationFn: () => api.delete(`/posts/${post._id}`),
    onSuccess: () => {
      toast.success('Post deleted');
      setMenu(false);
      onDeleted?.(post._id);
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['profile-posts'] });
    },
    onError: (e) => toast.error('Delete failed', apiError(e).message),
  });

  const shareLink = async () => {
    const url = `${location.origin}/app/p/${post._id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${post.author.name} on FitForge`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch {
      /* cancelled */
    }
  };

  const long = post.caption.length > 140;
  return (
    <article className="card overflow-hidden">
      <header className="flex items-center gap-3 p-3.5">
        <Link to={`/app/u/${post.author.username}`}><Avatar src={post.author.avatarUrl} name={post.author.name} size="md" /></Link>
        <div className="min-w-0 flex-1">
          <Link to={`/app/u/${post.author.username}`} className="block truncate text-sm font-semibold hover:underline">{post.author.name}</Link>
          <p className="truncate text-xs text-muted">@{post.author.username} · {timeAgo(post.createdAt)}{post.author.level ? ` · LV ${post.author.level}` : ''}</p>
        </div>
        {post.challengeId && <span className="flex items-center gap-1 rounded-full bg-volt/15 px-2 py-1 text-2xs font-bold text-volt-ink"><Trophy className="h-3 w-3" />Challenge</span>}
        <button aria-label="Post options" onClick={() => setMenu(true)} className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink"><MoreHorizontal className="h-5 w-5" /></button>
      </header>

      <Carousel post={post} onDoubleTap={() => !liked && like.mutate(true)} />

      <div className="p-3.5">
        <div className="flex items-center gap-1">
          <button aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={() => like.mutate(!liked)} className="rounded-full p-2 transition-transform active:scale-75">
            <motion.span key={String(liked)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 15 }} className="block">
              <Heart className={cx('h-6 w-6', liked ? 'fill-danger text-danger' : '')} />
            </motion.span>
          </button>
          <button aria-label="Comments" onClick={() => setShowComments(true)} className="rounded-full p-2 active:scale-90"><MessageCircle className="h-6 w-6" /></button>
          <button aria-label="Share" onClick={shareLink} className="rounded-full p-2 active:scale-90"><Send className="h-6 w-6" /></button>
          <button aria-label={saved ? 'Unsave' : 'Save'} aria-pressed={saved} onClick={() => save.mutate(!saved)} className="ml-auto rounded-full p-2 active:scale-90">
            <Bookmark className={cx('h-6 w-6', saved && 'fill-ink')} />
          </button>
        </div>
        <p className="num mt-1 px-2 text-sm font-semibold">{compact(likes)} {likes === 1 ? 'like' : 'likes'}</p>
        {post.caption && (
          <p className="mt-1 whitespace-pre-line break-words px-2 text-sm">
            <Link to={`/app/u/${post.author.username}`} className="mr-1.5 font-semibold">{post.author.username}</Link>
            <RichText text={long && !expanded ? `${post.caption.slice(0, 140)}…` : post.caption} />
            {long && !expanded && <button className="ml-1 text-muted" onClick={() => setExpanded(true)}>more</button>}
          </p>
        )}
        {comments > 0 && <button className="mt-1.5 px-2 text-sm text-muted hover:text-ink" onClick={() => setShowComments(true)}>View {comments === 1 ? '1 comment' : `all ${comments} comments`}</button>}
      </div>

      <CommentsSheet open={showComments} onClose={() => setShowComments(false)} post={post} onCount={(d) => setComments((c) => c + d)} />

      <Sheet open={menu} onClose={() => setMenu(false)} size="sm" title="Post options">
        <div className="space-y-2">
          <Button variant="secondary" block leftIcon={<Link2 className="h-4 w-4" />} onClick={() => { navigator.clipboard?.writeText(`${location.origin}/app/p/${post._id}`); toast.success('Link copied'); setMenu(false); }}>Copy link</Button>
          <Link to={`/app/p/${post._id}`} onClick={() => setMenu(false)}><Button variant="secondary" block className="mt-2">Open post</Button></Link>
          {isMine || me.role === 'admin' ? (
            <Button variant="danger" block leftIcon={<Trash2 className="h-4 w-4" />} loading={del.isPending} onClick={() => confirm('Delete this post permanently?') && del.mutate()}>Delete post</Button>
          ) : (
            <Button variant="danger" block leftIcon={<Flag className="h-4 w-4" />} onClick={() => { setMenu(false); setReport(true); }}>Report</Button>
          )}
        </div>
      </Sheet>
      <ReportSheet open={report} onClose={() => setReport(false)} targetType="post" targetId={post._id} />
    </article>
  );
});

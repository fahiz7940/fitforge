import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { Heart, Loader2, MessageCircle, Send, Trash2 } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx, timeAgo } from '@/lib/format';
import { useCursorList } from '@/lib/hooks';
import { getSocket } from '@/lib/socket';
import type { Comment, Page, Post } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { RichText } from './RichText';

function CommentRow({ c, post, onReply, onDeleted }: { c: Comment; post: Post; onReply: (c: Comment) => void; onDeleted: () => void }) {
  const me = useAuth((s) => s.user)!;
  const [liked, setLiked] = useState(c.viewerLiked);
  const [likes, setLikes] = useState(c.likeCount);
  const [showReplies, setShowReplies] = useState(false);
  const like = useMutation({
    mutationFn: (next: boolean) => (next ? api.post(`/comments/${c._id}/like`) : api.delete(`/comments/${c._id}/like`)),
    onMutate: (next) => {
      setLiked(next);
      setLikes((n) => n + (next ? 1 : -1));
    },
    onError: (_e, next) => {
      setLiked(!next);
      setLikes((n) => n - (next ? 1 : -1));
    },
  });
  const del = useMutation({ mutationFn: () => api.delete(`/comments/${c._id}`), onSuccess: onDeleted, onError: (e) => toast.error('Delete failed', apiError(e).message) });
  const canDelete = c.author?._id === me.id || post.author._id === me.id;
  return (
    <li className="py-2.5">
      <div className="flex gap-3">
        {c.author ? <Avatar src={c.author.avatarUrl} name={c.author.name} size="sm" /> : <span className="h-8 w-8 rounded-full bg-surface-3" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            {c.author && <Link to={`/app/u/${c.author.username}`} className="mr-1.5 font-semibold">{c.author.username}</Link>}
            {c.deletedAt ? <span className="italic text-muted">Comment deleted</span> : <RichText text={c.body} />}
          </p>
          <div className="mt-1 flex items-center gap-4 text-xs text-muted">
            <span>{timeAgo(c.createdAt)}</span>
            {likes > 0 && <span className="num">{likes} like{likes > 1 ? 's' : ''}</span>}
            {!c.parentId && !c.deletedAt && <button className="font-semibold hover:text-ink" onClick={() => onReply(c)}>Reply</button>}
            {canDelete && !c.deletedAt && <button aria-label="Delete comment" className="hover:text-danger" onClick={() => del.mutate()}><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
          {!c.parentId && c.replyCount > 0 && (
            <button className="mt-2 flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink" onClick={() => setShowReplies((s) => !s)}>
              <span className="h-px w-6 bg-surface-3" /> {showReplies ? 'Hide replies' : `View ${c.replyCount} repl${c.replyCount > 1 ? 'ies' : 'y'}`}
            </button>
          )}
          {showReplies && <Thread post={post} parentId={c._id} onReply={onReply} />}
        </div>
        {!c.deletedAt && (
          <button aria-label={liked ? 'Unlike comment' : 'Like comment'} onClick={() => like.mutate(!liked)} className="self-start p-1 active:scale-75">
            <Heart className={cx('h-4 w-4', liked ? 'fill-danger text-danger' : 'text-muted')} />
          </button>
        )}
      </div>
    </li>
  );
}

function Thread({ post, parentId, onReply }: { post: Post; parentId: string | null; onReply: (c: Comment) => void }) {
  const key = ['comments', post._id, parentId ?? 'root'];
  const list = useCursorList<Comment>(key, `/posts/${post._id}/comments`, parentId ? { parentId } : {});
  const qc = useQueryClient();
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  if (list.isLoading) return <div className="space-y-3 py-2">{[0, 1].map((i) => <Skeleton key={i} className="h-10" />)}</div>;
  if (!parentId && !items.length)
    return (
      <div className="flex flex-col items-center py-10 text-center text-sm text-muted">
        <MessageCircle className="mb-2 h-8 w-8" /> No comments yet. Start the hype! 🔥
      </div>
    );
  return (
    <>
      <ul className={cx(parentId && 'mt-1')}>
        {items.map((c) => <CommentRow key={c._id} c={c} post={post} onReply={onReply} onDeleted={() => qc.invalidateQueries({ queryKey: ['comments', post._id] })} />)}
      </ul>
      {list.hasNextPage && (
        <button className="py-2 text-xs font-semibold text-muted hover:text-ink" onClick={() => list.fetchNextPage()}>
          {list.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}
    </>
  );
}

export function CommentsSheet({ open, onClose, post, onCount }: { open: boolean; onClose: () => void; post: Post; onCount?: (delta: number) => void }) {
  const me = useAuth((s) => s.user)!;
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const qc = useQueryClient();

  // Live comments from other users while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const s = getSocket();
    s?.emit('join', `post:${post._id}`);
    const onNew = (c: Comment) => {
      if (c.author?._id === me.id) return;
      qc.invalidateQueries({ queryKey: ['comments', post._id] });
      onCount?.(1);
    };
    s?.on('comment:new', onNew);
    return () => {
      s?.off('comment:new', onNew);
      s?.emit('leave', `post:${post._id}`);
    };
  }, [open, post._id, qc, me.id, onCount]);

  const send = useMutation({
    mutationFn: async () => (await api.post<Comment>(`/posts/${post._id}/comments`, { body, parentId: replyTo?._id ?? null })).data,
    onSuccess: (c) => {
      const key = ['comments', post._id, c.parentId ?? 'root'];
      qc.setQueryData<InfiniteData<Page<Comment>>>(key, (old) =>
        old ? { ...old, pages: old.pages.map((p, i) => (i === old.pages.length - 1 ? { ...p, items: [...p.items, c] } : p)) } : old,
      );
      if (c.parentId) qc.invalidateQueries({ queryKey: ['comments', post._id, 'root'] });
      setBody('');
      setReplyTo(null);
      onCount?.(1);
    },
    onError: (e) => toast.error('Couldn’t comment', apiError(e).message),
  });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Comments"
      footer={
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) send.mutate();
          }}
        >
          {replyTo && (
            <p className="mb-2 flex items-center justify-between text-xs text-muted">
              Replying to @{replyTo.author?.username}
              <button type="button" className="font-semibold hover:text-ink" onClick={() => setReplyTo(null)}>Cancel</button>
            </p>
          )}
          <div className="flex items-center gap-2">
            <Avatar src={me.avatarUrl} name={me.name} size="sm" />
            <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder={replyTo ? 'Write a reply…' : 'Add a comment…'} aria-label="Comment" className="h-11 flex-1 rounded-full bg-surface-2 px-4 text-sm outline-none hairline focus:ring-2 focus:ring-volt/60" />
            <button type="submit" aria-label="Post comment" disabled={!body.trim() || send.isPending} className="flex h-11 w-11 items-center justify-center rounded-full bg-volt text-volt-fg transition-transform active:scale-90 disabled:opacity-40">
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </form>
      }
    >
      {open && <Thread post={post} parentId={null} onReply={setReplyTo} />}
    </Sheet>
  );
}

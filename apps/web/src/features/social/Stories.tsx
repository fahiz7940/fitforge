import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, Plus, Trash2, X } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { uploadMedia, validateFile } from '@/lib/upload';
import type { Author, Media } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

interface StoryItem {
  _id: string;
  media: Media;
  caption: string;
  createdAt: string;
  seen: boolean;
  viewCount?: number;
}
interface Group {
  author: Author;
  stories: StoryItem[];
  hasUnseen: boolean;
  isMe: boolean;
}

const DURATION = 5000;

function Viewer({ groups, start, onClose }: { groups: Group[]; start: number; onClose: () => void }) {
  const [g, setG] = useState(start);
  const [s, setS] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const qc = useQueryClient();
  const group = groups[g];
  const story = group?.stories[s];
  const tick = useRef<number>();

  const next = () => {
    setElapsed(0);
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setS(0);
    } else onClose();
  };
  const prev = () => {
    setElapsed(0);
    if (s > 0) setS(s - 1);
    else if (g > 0) {
      setG(g - 1);
      setS(0);
    }
  };

  useEffect(() => {
    if (!story) return;
    if (!story.seen && !group.isMe) api.post(`/stories/${story._id}/view`).then(() => qc.invalidateQueries({ queryKey: ['stories'] }));
  }, [story, group, qc]);

  useEffect(() => {
    if (paused || !story || story.media.type === 'video') return;
    const started = Date.now() - elapsed;
    tick.current = window.setInterval(() => {
      const e = Date.now() - started;
      setElapsed(e);
      if (e >= DURATION) next();
    }, 50);
    return () => clearInterval(tick.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, story?._id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const del = useMutation({
    mutationFn: () => api.delete(`/stories/${story!._id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stories'] });
      toast.success('Story deleted');
      onClose();
    },
  });

  if (!group || !story) return null;
  return createPortal(
    <motion.div className="fixed inset-0 z-modal flex items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label={`${group.author.name}'s story`}>
      <div className="relative h-full w-full max-w-md overflow-hidden sm:h-[92dvh] sm:rounded-2xl" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        {story.media.type === 'video' ? (
          <video key={story._id} src={story.media.url} autoPlay playsInline className="h-full w-full object-contain" onEnded={next} />
        ) : (
          <img key={story._id} src={story.media.url} alt={story.caption || `${group.author.name}'s story`} className="h-full w-full object-contain" />
        )}
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent p-3">
          <div className="flex gap-1">
            {group.stories.map((x, i) => (
              <div key={x._id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                <div className="h-full bg-white" style={{ width: i < s ? '100%' : i === s ? `${Math.min(100, (elapsed / DURATION) * 100)}%` : '0%' }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-white">
            <Avatar src={group.author.avatarUrl} name={group.author.name} size="sm" />
            <Link to={`/app/u/${group.author.username}`} onClick={onClose} className="text-sm font-semibold">{group.author.username}</Link>
            <span className="text-xs text-white/70">{timeAgo(story.createdAt)}</span>
            <div className="ml-auto flex items-center gap-1">
              {group.isMe && <span className="flex items-center gap-1 text-xs text-white/80"><Eye className="h-4 w-4" />{story.viewCount ?? 0}</span>}
              {group.isMe && <button aria-label="Delete story" onClick={(e) => { e.stopPropagation(); del.mutate(); }} className="rounded-full p-2 hover:bg-white/10"><Trash2 className="h-5 w-5" /></button>}
              <button aria-label="Close stories" onClick={onClose} className="rounded-full p-2 hover:bg-white/10"><X className="h-6 w-6" /></button>
            </div>
          </div>
        </div>
        {story.caption && <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-6 text-center text-white">{story.caption}</p>}
        <button aria-label="Previous story" className="absolute inset-y-16 left-0 w-1/3" onClick={prev} />
        <button aria-label="Next story" className="absolute inset-y-16 right-0 w-1/3" onClick={next} />
      </div>
      <button aria-label="Previous" onClick={prev} className="absolute left-4 hidden rounded-full bg-white/10 p-3 text-white hover:bg-white/20 md:block"><ChevronLeft /></button>
      <button aria-label="Next" onClick={next} className="absolute right-4 hidden rounded-full bg-white/10 p-3 text-white hover:bg-white/20 md:block"><ChevronRight /></button>
    </motion.div>,
    document.body,
  );
}

export function StoryTray() {
  const me = useAuth((s) => s.user)!;
  const { data, isLoading } = useQuery({ queryKey: ['stories'], queryFn: async () => (await api.get<{ items: Group[] }>('/stories')).data.items, refetchInterval: 120_000 });
  const [open, setOpen] = useState<number | null>(null);
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: async (f: File) => {
      const media = await uploadMedia(f, 'stories');
      return api.post('/stories', { media, caption: '' });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stories'] });
      toast.success('Story posted. Live for 24h.');
    },
    onError: (e) => toast.error('Story upload failed', apiError(e).message),
  });
  const groups = data ?? [];
  const mine = groups.find((g) => g.isMe);

  return (
    <div className="-mx-4 mb-5 flex gap-4 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
      <div className="flex w-16 shrink-0 flex-col items-center gap-1.5">
        <div className="relative">
          <button aria-label={mine ? 'View your story' : 'Add story'} onClick={() => mine && setOpen(groups.indexOf(mine))} disabled={!mine}>
            <Avatar src={me.avatarUrl} name={me.name} size="lg" ring={mine ? (mine.hasUnseen ? 'unseen' : 'seen') : null} />
          </button>
          <label className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-volt text-volt-fg ring-2 ring-bg" aria-label="Add to your story">
            {upload.isPending ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-volt-fg border-t-transparent" /> : <Plus className="h-4 w-4" />}
            <input type="file" accept="image/*,video/mp4,video/webm" className="sr-only" disabled={!me.emailVerified || upload.isPending} onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const err = validateFile(f);
              if (err) return toast.error(err);
              upload.mutate(f);
            }} />
          </label>
        </div>
        <span className="w-full truncate text-center text-2xs text-muted">Your story</span>
      </div>
      {isLoading
        ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-14 shrink-0 rounded-full" />)
        : groups.filter((g) => !g.isMe).map((g) => (
            <button key={g.author._id} className="flex w-16 shrink-0 flex-col items-center gap-1.5" onClick={() => setOpen(groups.indexOf(g))} aria-label={`${g.author.name}'s story`}>
              <Avatar src={g.author.avatarUrl} name={g.author.name} size="lg" ring={g.hasUnseen ? 'unseen' : 'seen'} />
              <span className="w-full truncate text-center text-2xs">{g.author.username}</span>
            </button>
          ))}
      <AnimatePresence>{open !== null && <Viewer groups={groups} start={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </div>
  );
}

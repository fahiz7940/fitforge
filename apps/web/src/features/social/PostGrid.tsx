import { Link } from 'react-router-dom';
import { Heart, Layers, MessageCircle, Play } from 'lucide-react';
import { compact } from '@/lib/format';
import type { Post } from '@/lib/types';
import { Skeleton } from '@/components/ui/States';

/** Instagram-style 3-column grid with hover stats. */
export function PostGrid({ posts, loading }: { posts: Post[]; loading?: boolean }) {
  if (loading) return <div className="grid grid-cols-3 gap-1 sm:gap-2">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-md" />)}</div>;
  return (
    <div className="grid grid-cols-3 gap-1 sm:gap-2">
      {posts.map((p) => {
        const m = p.media[0];
        return (
          <Link key={p._id} to={`/app/p/${p._id}`} className="group relative aspect-square overflow-hidden rounded-md bg-surface-2" aria-label={`Post by ${p.author.username}`}>
            {m?.type === 'video' ? <video src={m.url} className="h-full w-full object-cover" muted preload="metadata" /> : <img src={m?.url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-slow group-hover:scale-105" />}
            {p.media.length > 1 && <Layers className="absolute right-2 top-2 h-4 w-4 text-white drop-shadow" />}
            {m?.type === 'video' && <Play className="absolute right-2 top-2 h-4 w-4 fill-white text-white drop-shadow" />}
            <div className="absolute inset-0 flex items-center justify-center gap-4 bg-black/50 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
              <span className="flex items-center gap-1"><Heart className="h-4 w-4 fill-white" />{compact(p.likeCount)}</span>
              <span className="flex items-center gap-1"><MessageCircle className="h-4 w-4 fill-white" />{compact(p.commentCount)}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

import { useParams } from 'react-router-dom';
import { Hash } from 'lucide-react';
import { useCursorList, useInView } from '@/lib/hooks';
import type { Post } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { PostGrid } from './PostGrid';

export default function TagPage() {
  const { tag = '' } = useParams();
  const list = useCursorList<Post>(['tag', tag], `/explore/tags/${encodeURIComponent(tag)}`);
  const sentinel = useInView<HTMLDivElement>(() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage(), list.hasNextPage);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const count = (list.data?.pages[0] as unknown as { count?: number } | undefined)?.count ?? 0;
  return (
    <div>
      <PageHeader eyebrow="Hashtag" title={<span className="flex items-center gap-2"><Hash className="h-7 w-7 text-cyan" />{tag}</span>} subtitle={`${count} post${count === 1 ? '' : 's'}`} />
      {list.error ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : !list.isLoading && !items.length ? (
        <EmptyState icon={<Hash className="h-6 w-6" />} title={`No posts with #${tag}`} body="Use this tag in your next post to start the trend." />
      ) : (
        <>
          <PostGrid posts={items} loading={list.isLoading} />
          <div ref={sentinel} className="flex justify-center py-6">{list.isFetchingNextPage && <Spinner />}</div>
        </>
      )}
    </div>
  );
}

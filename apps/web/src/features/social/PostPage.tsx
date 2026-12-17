import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import type { Post } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { PostSkeleton } from './FeedPage';
import { PostCard } from './PostCard';

export default function PostPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['post', id], queryFn: async () => (await api.get<Post>(`/posts/${id}`)).data });
  const notFound = (error as { response?: { status?: number } })?.response?.status === 404;
  return (
    <div className="mx-auto max-w-xl">
      <Button variant="ghost" size="sm" className="mb-4" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => nav(-1)}>Back</Button>
      {isLoading ? <PostSkeleton /> : notFound ? <EmptyState title="Post not available" body="It may have been deleted, or the account is private." /> : error ? <ErrorState error={error} onRetry={refetch} /> : data ? <PostCard post={data} onDeleted={() => nav('/app/feed')} /> : null}
    </div>
  );
}

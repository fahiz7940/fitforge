import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '@/lib/api';
import { refreshMe } from '@/lib/queries';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';

/** Optimistic follow / unfollow / request toggle. */
export function FollowButton({ userId, initial, size = 'md', onChange }: { userId: string; initial: 'active' | 'pending' | null; size?: 'sm' | 'md'; onChange?: (s: 'active' | 'pending' | null) => void }) {
  const [status, setStatus] = useState(initial);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async (follow: boolean) => (follow ? (await api.post<{ status: 'active' | 'pending' }>(`/users/${userId}/follow`)).data.status : (await api.delete(`/users/${userId}/follow`), null)),
    onMutate: (follow) => setStatus(follow ? 'active' : null),
    onSuccess: (s) => {
      setStatus(s);
      onChange?.(s);
      if (s === 'pending') toast.info('Follow request sent');
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
      void refreshMe();
    },
    onError: (e, follow) => {
      setStatus(follow ? null : 'active');
      toast.error('Couldn’t update', apiError(e).message);
    },
  });
  const label = status === 'active' ? 'Following' : status === 'pending' ? 'Requested' : 'Follow';
  return (
    <Button size={size === 'sm' ? 'sm' : 'md'} variant={status ? 'secondary' : 'primary'} disabled={m.isPending} onClick={() => m.mutate(!status)} aria-pressed={Boolean(status)}>
      {label}
    </Button>
  );
}

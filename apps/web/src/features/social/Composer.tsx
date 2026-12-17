import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trophy, X } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx } from '@/lib/format';
import { handleXp, useTodayChallenge } from '@/lib/queries';
import { uploadMedia, validateFile } from '@/lib/upload';
import type { Post, XpResult } from '@/lib/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Controls';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';

interface Picked {
  file: File;
  url: string;
}

/** New post: up to 10 photos/videos, caption with #tags/@mentions, optional challenge proof. */
export function Composer({ open, onClose, challengeProof }: { open: boolean; onClose: () => void; challengeProof?: boolean }) {
  const me = useAuth((s) => s.user)!;
  const [files, setFiles] = useState<Picked[]>([]);
  const [caption, setCaption] = useState('');
  const [progress, setProgress] = useState(0);
  const today = useTodayChallenge();
  const [asProof, setAsProof] = useState(Boolean(challengeProof));
  const qc = useQueryClient();
  useEffect(() => setAsProof(Boolean(challengeProof)), [challengeProof, open]);
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);

  const add = (list: FileList | null) => {
    if (!list) return;
    const next: Picked[] = [];
    for (const f of Array.from(list)) {
      const err = validateFile(f);
      if (err) {
        toast.error(err);
        continue;
      }
      next.push({ file: f, url: URL.createObjectURL(f) });
    }
    setFiles((cur) => [...cur, ...next].slice(0, 10));
  };

  const submit = useMutation({
    mutationFn: async () => {
      const media = [];
      for (let i = 0; i < files.length; i++) {
        media.push(await uploadMedia(files[i].file, 'posts', (p) => setProgress(Math.round(((i + p / 100) / files.length) * 100))));
      }
      const challengeId = asProof && today.data?.challenge ? today.data.challenge._id : undefined;
      return (await api.post<{ post: Post; xp: XpResult }>('/posts', { caption, media, challengeId })).data;
    },
    onSuccess: (d) => {
      handleXp(d.xp);
      toast.success('Posted! 🎉');
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['profile-posts'] });
      setFiles([]);
      setCaption('');
      setProgress(0);
      onClose();
    },
    onError: (e) => {
      setProgress(0);
      toast.error('Couldn’t post', apiError(e).message);
    },
  });

  return (
    <Sheet
      open={open}
      onClose={() => !submit.isPending && onClose()}
      title="New post"
      size="lg"
      footer={
        <div className="flex items-center gap-3">
          {submit.isPending && <span className="num text-xs text-muted">Uploading {progress}%</span>}
          <Button className="ml-auto" disabled={!files.length || !me.emailVerified} loading={submit.isPending} onClick={() => submit.mutate()}>Share</Button>
        </div>
      }
    >
      {!me.emailVerified && <p className="mb-4 rounded-lg bg-warning/10 p-3 text-sm text-warning">Verify your email to start posting. Use the link in the banner at the top of the app.</p>}
      <div className="flex gap-3">
        <Avatar src={me.avatarUrl} name={me.name} size="md" />
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={3} placeholder="Share your session, PR or progress… use #tags and @mentions" aria-label="Caption" className="flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted" data-autofocus />
      </div>
      <p className="num mt-1 text-right text-2xs text-muted">{caption.length}/2200</p>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {files.map((f, i) => (
          <div key={f.url} className="relative aspect-square overflow-hidden rounded-lg bg-surface-2">
            {f.file.type.startsWith('video') ? <video src={f.url} className="h-full w-full object-cover" muted /> : <img src={f.url} alt="" className="h-full w-full object-cover" />}
            <button aria-label="Remove media" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="glass absolute right-1 top-1 rounded-full p-1"><X className="h-3.5 w-3.5" /></button>
            {i === 0 && <span className="glass absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-2xs font-semibold">Cover</span>}
          </div>
        ))}
        {files.length < 10 && (
          <label className={cx('flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-surface-3 text-xs text-muted transition-colors hover:border-volt hover:text-volt-ink', !files.length && 'col-span-3 sm:col-span-4 aspect-[3/1]')}>
            <ImagePlus className="h-6 w-6" />
            {files.length ? 'Add' : 'Add photos or a short video'}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          </label>
        )}
      </div>
      {today.data?.challenge && (
        <div className="mt-4 rounded-xl bg-surface-2 px-4 hairline">
          <Switch checked={asProof} onChange={setAsProof} label={`Proof for “${today.data.challenge.title}”`} description="Tags this post to today’s challenge." />
        </div>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><Trophy className="h-3.5 w-3.5 text-volt-ink" /> Posting earns +15 XP</p>
    </Sheet>
  );
}

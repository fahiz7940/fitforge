import { forwardRef, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { Download, Send } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { compact } from '@/lib/format';
import { handleXp } from '@/lib/queries';
import { uploadMedia } from '@/lib/upload';
import type { XpResult } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { LogoMark } from '@/components/ui/Logo';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';

export interface ShareData {
  title: string;
  date: string;
  durationMin: number;
  volumeKg: number;
  sets: number;
  prs: { exercise: string; weightKg: number; reps: number }[];
  top: { name: string; best: string }[];
  streak: number;
}

/** 9:16 story-style card. Uses inline colors so html-to-image renders it identically in both themes. */
export const ShareCardArt = forwardRef<HTMLDivElement, { d: ShareData; name: string }>(function ShareCardArt({ d, name }, ref) {
  return (
    <div ref={ref} style={{ width: 360, height: 640, background: 'radial-gradient(circle at 20% 10%, #2a3a06 0%, #07080A 45%), #07080A', color: '#F2F4F7', fontFamily: 'Inter, sans-serif' }} className="relative overflow-hidden rounded-2xl p-7">
      <div style={{ position: 'absolute', right: -80, bottom: -80, width: 260, height: 260, borderRadius: 999, background: 'rgba(139,92,246,.35)', filter: 'blur(60px)' }} />
      <div className="relative flex items-center gap-2">
        <LogoMark className="h-8 w-8" />
        <span style={{ fontFamily: '"Space Grotesk"', fontWeight: 700, fontSize: 18 }}>Fit<span style={{ color: '#C8FF3D' }}>Forge</span></span>
      </div>
      <p className="relative mt-10" style={{ fontFamily: '"JetBrains Mono"', fontSize: 11, letterSpacing: '.18em', color: '#98A2B3', textTransform: 'uppercase' }}>{d.date} · {name}</p>
      <h2 className="relative mt-2" style={{ fontFamily: '"Space Grotesk"', fontWeight: 700, fontSize: 38, lineHeight: 1.05 }}>{d.title}</h2>
      <div className="relative mt-8 grid grid-cols-3 gap-3">
        {[[`${d.durationMin}`, 'min'], [compact(d.volumeKg), 'kg lifted'], [`${d.sets}`, 'sets']].map(([v, l]) => (
          <div key={l} style={{ background: 'rgba(255,255,255,.06)', borderRadius: 14, padding: '12px 8px', textAlign: 'center' }}>
            <p style={{ fontFamily: '"JetBrains Mono"', fontWeight: 700, fontSize: 22 }}>{v}</p>
            <p style={{ fontSize: 11, color: '#98A2B3' }}>{l}</p>
          </div>
        ))}
      </div>
      {d.prs.length > 0 && (
        <div className="relative mt-6" style={{ background: '#C8FF3D', color: '#07080A', borderRadius: 16, padding: 16 }}>
          <p style={{ fontWeight: 800, fontSize: 14 }}>🏆 {d.prs.length} NEW PR{d.prs.length > 1 ? 'S' : ''}</p>
          {d.prs.slice(0, 2).map((p) => <p key={p.exercise} style={{ fontSize: 13, marginTop: 4 }}>{p.exercise}: {p.weightKg > 0 ? `${p.weightKg} kg × ${p.reps}` : `${p.reps} reps`}</p>)}
        </div>
      )}
      <div className="relative mt-6 space-y-2">
        {d.top.slice(0, d.prs.length ? 3 : 5).map((t) => (
          <div key={t.name} className="flex justify-between" style={{ fontSize: 14, borderBottom: '1px solid rgba(255,255,255,.08)', paddingBottom: 8 }}>
            <span>{t.name}</span>
            <span style={{ fontFamily: '"JetBrains Mono"', color: '#C8FF3D' }}>{t.best}</span>
          </div>
        ))}
      </div>
      <p className="absolute bottom-7 left-7" style={{ fontSize: 13, color: '#98A2B3' }}>🔥 {d.streak}-day streak · fitforge.app</p>
    </div>
  );
});

export function ShareSheet({ open, onClose, data }: { open: boolean; onClose: () => void; data: ShareData | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const user = useAuth((s) => s.user);
  const [busy, setBusy] = useState<'dl' | 'post' | null>(null);
  const nav = useNavigate();

  const render = async () => toPng(ref.current!, { pixelRatio: 3, cacheBust: true });

  const download = async () => {
    setBusy('dl');
    try {
      const url = await render();
      const a = document.createElement('a');
      a.href = url;
      a.download = `fitforge-${data?.date ?? 'workout'}.png`;
      a.click();
    } catch {
      toast.error('Couldn’t create the image');
    } finally {
      setBusy(null);
    }
  };

  const post = async () => {
    if (!user?.emailVerified) return toast.error('Verify your email to post', 'Use the link in the banner at the top.');
    setBusy('post');
    try {
      const url = await render();
      const blob = await (await fetch(url)).blob();
      const media = await uploadMedia(new File([blob], 'workout.png', { type: 'image/png' }), 'posts');
      const caption = `${data!.title} done ✅ ${data!.prs.length ? `${data!.prs.length} new PR${data!.prs.length > 1 ? 's' : ''} 🏆 ` : ''}#fitforge #workout`;
      const r = await api.post<{ xp: XpResult }>('/posts', { caption, media: [media] });
      handleXp(r.data.xp);
      toast.success('Shared to your feed');
      onClose();
      nav('/app/feed');
    } catch (e) {
      toast.error('Couldn’t post', apiError(e).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Share your workout" size="sm" footer={<div className="flex gap-2"><Button variant="secondary" className="flex-1" leftIcon={<Download className="h-4 w-4" />} loading={busy === 'dl'} onClick={download}>Save image</Button><Button className="flex-1" leftIcon={<Send className="h-4 w-4" />} loading={busy === 'post'} onClick={post}>Post to feed</Button></div>}>
      {data && (
        <div className="flex justify-center">
          <div className="origin-top scale-[0.85] sm:scale-100">
            <ShareCardArt ref={ref} d={data} name={user?.name ?? ''} />
          </div>
        </div>
      )}
    </Sheet>
  );
}

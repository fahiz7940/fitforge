import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Send, Sparkles, Trash2 } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx } from '@/lib/format';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

interface Msg {
  _id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: 'local' | 'claude' | 'rules';
  createdAt: string;
}

const PROMPTS = ['What should I train today?', 'How much protein do I need?', 'I’m sore, should I still train?', 'How do I break a plateau?', 'Can I swap an exercise?'];

/** Minimal, safe markdown: **bold** and line breaks only (rendered as React nodes, never HTML). */
function Md({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={cx(line.trim() === '' ? 'h-2' : '', 'leading-relaxed')}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>))}
        </p>
      ))}
    </>
  );
}

export default function CoachPage() {
  const me = useAuth((s) => s.user)!;
  const mode = useQuery({ queryKey: ['coach-mode'], queryFn: async () => (await api.get<{mode:string}>('/coach/mode')).data.mode });
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['coach'], queryFn: async () => (await api.get<{ items: Msg[] }>('/coach/messages')).data.items });
  const send = useMutation({
    mutationFn: async (message: string) => (await api.post<{ user: Msg; assistant: Msg }>('/coach/messages', { message })).data,
    onMutate: (message) => {
      const optimistic: Msg = { _id: `tmp-${Date.now()}`, role: 'user', content: message, createdAt: new Date().toISOString() };
      qc.setQueryData<Msg[]>(['coach'], (old) => [...(old ?? []), optimistic]);
      setText('');
    },
    onSuccess: (d) => qc.setQueryData<Msg[]>(['coach'], (old) => [...(old ?? []).filter((m) => !m._id.startsWith('tmp-')), d.user, d.assistant]),
    onError: (e) => {
      qc.setQueryData<Msg[]>(['coach'], (old) => (old ?? []).filter((m) => !m._id.startsWith('tmp-')));
      toast.error('Coach is unavailable', apiError(e).message);
    },
  });
  const clear = useMutation({ mutationFn: () => api.delete('/coach/messages'), onSuccess: () => qc.setQueryData(['coach'], []) });

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'instant', block: 'end' });
  }, [data?.length, send.isPending]);

  const msgs = data ?? [];
  return (
    <div className="mx-auto flex max-w-3xl flex-col" style={{ minHeight: 'calc(100dvh - 9rem)' }}>
      <PageHeader eyebrow={mode.data ?? 'Coach'} title="Ask your coach" subtitle="Ask about your next workout, nutrition targets or recent sessions. For medical advice, consult a clinician." actions={msgs.length ? <Button variant="ghost" size="sm" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => confirm('Clear the conversation?') && clear.mutate()}>Clear</Button> : undefined} />
      <div className="flex-1 space-y-4 pb-4" aria-live="polite">
        {isLoading ? (
          <div className="space-y-3"><Skeleton className="h-16 w-2/3" /><Skeleton className="ml-auto h-12 w-1/2" /></div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !msgs.length ? (
          <div className="card flex flex-col items-center p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-grad-brand shadow-glow-violet"><Bot className="h-8 w-8 text-white" /></span>
            <h2 className="mt-4 text-xl font-semibold">Hey {me.name.split(' ')[0]}, how can I help?</h2>
            <p className="mt-1 text-sm text-muted">Try one of these:</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {PROMPTS.map((p) => <button key={p} onClick={() => send.mutate(p)} className="rounded-full bg-surface-2 px-4 py-2 text-sm hairline hover:bg-surface-3">{p}</button>)}
            </div>
          </div>
        ) : (
          msgs.map((m) => (
            <motion.div key={m._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
              {m.role === 'assistant' ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-grad-brand"><Sparkles className="h-4 w-4 text-white" /></span> : <Avatar src={me.avatarUrl} name={me.name} size="sm" />}
              <div className={cx('max-w-[80%] [overflow-wrap:anywhere] rounded-2xl px-4 py-3 text-sm', m.role === 'user' ? 'rounded-tr-sm bg-volt text-volt-fg' : 'rounded-tl-sm bg-surface-1 hairline')}>
                <Md text={m.content} />
                {m.source && <p className="mt-2 text-xs text-muted">{{ local: 'Local AI · plan data', claude: 'Claude', rules: 'Plan-based reply' }[m.source]}</p>}
              </div>
            </motion.div>
          ))
        )}
        {send.isPending && (
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-grad-brand"><Sparkles className="h-4 w-4 text-white" /></span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-surface-1 px-4 py-3 hairline" aria-label="Coach is typing">
              {[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full bg-muted" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />)}
            </div>
          </div>
        )}
        <div ref={end} className="scroll-mb-44 lg:scroll-mb-24" />
      </div>
      <form className="glass sticky bottom-20 flex items-center gap-2 rounded-2xl p-2 lg:bottom-4" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !send.isPending) send.mutate(text.trim()); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Ask about training, food, recovery…" aria-label="Message" className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
        <Button type="submit" disabled={!text.trim()} loading={send.isPending} aria-label="Send"><Send className="h-4 w-4" /></Button>
      </form>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, Bot, Check, ChevronDown, Dumbbell, Flame, HeartPulse, Medal, Salad, Shield, Sparkles, Trophy, Users, Zap,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cx } from '@/lib/format';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { CountUp } from '@/components/ui/CountUp';
import { Logo } from '@/components/ui/Logo';
import { Ring } from '@/components/ui/Ring';
import { FAQ, PLANS, TESTIMONIALS } from './content';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.045, duration: 0.38, ease: [0.16, 1, 0.3, 1] } }),
};

function Nav() {
  const authed = useAuth((s) => s.status === 'authed');
  return (
    <header className="glass fixed inset-x-0 top-0 z-nav border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="FitForge home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-muted md:flex" aria-label="Sections">
          <a href="#features" className="hover:text-ink">Features</a>
          <a href="#challenge" className="hover:text-ink">Challenges</a>
          <a href="#pricing" className="hover:text-ink">Pricing</a>
          <a href="#faq" className="hover:text-ink">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          {authed ? (
            <Link to="/app"><Button size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>Open app</Button></Link>
          ) : (
            <>
              <Link to="/login" className="px-1 text-sm font-medium text-muted hover:text-ink">Sign in</Link>
              <Link to="/register"><Button size="sm">Start free</Button></Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Floating phone-style preview with live-feeling widgets. */
function HeroVisual() {
  return (
    <div className="relative mx-auto h-[460px] w-full max-w-[420px] sm:h-[520px]">
      <div className="absolute inset-0 rounded-full bg-volt/20 blur-[100px]" />
      <div className="absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-dashed border-volt/20" />
      <motion.div initial={{ opacity: 0, x: "-50%", y: 30, rotate: -4 }} animate={{ opacity: 1, x: "-50%", y: 0, rotate: -4 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="absolute left-1/2 top-4 w-[250px] sm:w-[270px]">
        <div className="card overflow-hidden rounded-2xl p-5 shadow-lift">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Sample day</span>
            <span className="flex items-center gap-1 text-xs font-semibold text-warning"><Flame className="h-4 w-4" />23</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <Ring value={0.72} size={92} stroke={9}>
              <span className="num text-lg font-bold">72%</span>
            </Ring>
            <div>
              <p className="font-display text-lg font-semibold leading-tight">Upper Power</p>
              <p className="text-xs text-muted">6 exercises · 54 min</p>
              <p className="mt-2 text-xs text-volt-ink">Bench 5×5 @ RPE 8</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[['2,140', 'kcal'], ['168g', 'protein'], ['2.8L', 'water']].map(([v, l]) => (
              <div key={l} className="rounded-lg bg-surface-2 py-2">
                <p className="num text-sm font-bold">{v}</p>
                <p className="text-2xs text-muted">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35, duration: 0.8 }} className="absolute bottom-24 left-0 animate-float">
        <div className="glass flex items-center gap-3 rounded-xl px-4 py-3 shadow-lift">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-volt text-volt-fg"><Trophy className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-semibold">New PR! 🏆</p>
            <p className="num text-xs text-muted">Deadlift 160 kg × 3</p>
          </div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.55, duration: 0.8 }} className="absolute bottom-6 right-0 [animation-delay:1.5s] animate-float">
        <div className="glass w-56 rounded-xl p-4 shadow-lift">
          <p className="eyebrow mb-2">Live leaderboard</p>
          {[['Maya', 100, 'from-volt to-cyan'], ['Omar', 86, 'from-cyan to-violet'], ['You', 74, 'from-violet to-danger']].map(([n, v, g], i) => (
            <div key={n as string} className="mb-1.5 flex items-center gap-2 text-xs">
              <span className="num w-3 text-muted">{i + 1}</span>
              <span className={cx('h-5 w-5 rounded-full bg-gradient-to-br', g as string)} />
              <span className="flex-1 font-medium">{n}</span>
              <span className="num text-volt-ink">{v}</span>
            </div>
          ))}
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.75 }} className="absolute right-2 top-10 sm:right-0">
        <div className="glass flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold shadow-lift">
          <Zap className="h-4 w-4 text-volt-ink" /> +120 XP
        </div>
      </motion.div>
    </div>
  );
}

const FEATURES = [
  { icon: Sparkles, title: 'AI plans built for your body', body: 'Pick your goal physique and we design a periodised program and meal plan around your equipment, injuries, diet and schedule.', span: 'md:col-span-2', accent: true },
  { icon: Salad, title: 'Macros, done for you', body: 'Calories come from Mifflin-St Jeor, never guesswork, with smart portions and a grocery list.' },
  { icon: Dumbbell, title: 'Logger with PR detection', body: 'Rest timer, set tracking and confetti every time you beat a record.' },
  { icon: Trophy, title: 'Daily community challenge', body: 'One challenge, everyone, every day. Climb the live leaderboard.', span: 'md:col-span-2' },
  { icon: Users, title: 'A feed that gets it', body: 'Share lifts, stories and progress with people chasing the same goals.' },
  { icon: Bot, title: 'AI coach on call', body: 'Ask anything about your plan, recovery or nutrition, any time.' },
  { icon: Medal, title: 'XP, streaks & badges', body: 'Every rep counts. Level up and keep the streak alive.' },
];

export default function LandingPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['community-stats'],
    queryFn: async () => (await api.get<{
      athletes: number; workouts: number; clubs: number;
      challenge: { title: string; emoji: string; participants: number; completions: number } | null;
    }>('/community/stats')).data,
    refetchInterval: 30000,
  });
  const challenge = data?.challenge;
  const stats = [
    { label: 'athletes', value: data?.athletes },
    { label: 'workouts logged', value: data?.workouts },
    { label: 'clubs', value: data?.clubs },
    { label: 'joined today’s challenge', value: challenge?.participants },
  ];
  const [openFaq, setOpenFaq] = useState(0);
  return (
    <div className="relative overflow-hidden bg-bg">
      <Nav />

      {/* Hero */}
      <section className="relative pt-28 sm:pt-36">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -left-40 top-20 h-[420px] w-[420px] rounded-full bg-violet/20 blur-[120px]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <motion.div variants={fadeUp} initial="hidden" animate="show" className="glass mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium">
              <span className="h-2 w-2 animate-pulse-glow rounded-full bg-volt" /> {challenge ? challenge.title + ' · ' + challenge.participants + ' joined today' : 'Daily community challenges'}
            </motion.div>
            <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1} className="text-6xl font-bold">
              Forge the body <br className="hidden sm:block" />
              you <span className="text-gradient">actually want.</span>
            </motion.h1>
            <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2} className="mt-6 max-w-xl text-lg text-muted">
              Personalised training and meal plans, a daily challenge with the whole community, and a feed full of people who train like you. Track progress. Feel it every day.
            </motion.p>
            <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3} className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register"><Button size="xl" rightIcon={<ArrowRight className="h-5 w-5" />}>Build my plan, free</Button></Link>
              <a href="#how"><Button size="xl" variant="outline">See how it works</Button></a>
            </motion.div>
            <motion.div variants={fadeUp} initial="hidden" animate="show" custom={4} className="mt-8 flex items-center gap-3 text-sm text-muted">
              <div className="flex -space-x-2">
                {['Aisha', 'Rahul', 'Leo', 'Mariam', 'Jonas'].map((n,i) => <Avatar src={'/demo/'+(i+1)+'.jpg'} key={n} name={n} size="sm" className="ring-2 ring-bg" />)}
              </div>
              For lifters, runners and first-timers.
            </motion.div>
          </div>
          <HeroVisual />
        </div>

        {/* Stats */}
        <div className="relative mx-auto mt-16 max-w-6xl px-4 sm:px-6">
          <div className="card grid grid-cols-2 gap-6 p-6 sm:grid-cols-4 sm:p-8">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="num text-3xl font-bold sm:text-4xl">{s.value != null ? <CountUp value={s.value} duration={700} /> : isLoading ? <span className="block h-9 w-20 animate-pulse rounded bg-surface-2" /> : '—'}</p>
                <p className="mt-1 text-sm text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="mt-20 overflow-hidden border-y bg-surface-1/50 py-4" aria-hidden>
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-display text-lg font-semibold text-muted">
          {[...Array(2)].flatMap((_, k) =>
            ['Lean & Toned', 'V-Taper', 'Muscular', 'Shredded', 'Powerlifter', 'Calisthenics', 'Glute-focused', 'Slim & Fit'].map((g) => (
              <span key={`${k}-${g}`} className="flex items-center gap-10">{g}<span className="text-volt-ink">✦</span></span>
            )),
          )}
        </div>
      </div>

      {/* Features bento */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 sm:px-6">
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }} variants={fadeUp} className="max-w-2xl">
          <p className="eyebrow mb-3">Everything in one place</p>
          <h2 className="text-5xl font-bold">Your coach, your crew and your progress, <span className="text-gradient-brand">all in one app.</span></h2>
        </motion.div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              variants={fadeUp}
              custom={i % 3}
              className={cx('card group relative overflow-hidden p-6 transition-transform duration-slow ease-out hover:-translate-y-1', f.span)}
            >
              {f.accent && <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-volt/15 blur-3xl" />}
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-volt/10 text-volt-ink transition-colors group-hover:bg-volt group-hover:text-volt-fg">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-xl font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-16 border-y bg-surface-1/40 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="eyebrow mb-3">60 seconds to your plan</p>
          <h2 className="text-5xl font-bold">Three steps. Zero guesswork.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              ['01', 'Pick your goal physique', 'Eight goal cards, from V-Taper to Glute-focused. Gender-inclusive and specific.'],
              ['02', 'Tell us about you', 'Body stats, schedule, equipment, injuries, diet and lifestyle. Your progress saves as you go.'],
              ['03', 'Train, log, level up', 'Follow your plan, log sets, beat PRs and climb the daily leaderboard.'],
            ].map(([n, t, b]) => (
              <div key={n} className="relative">
                <span className="num text-6xl font-bold text-volt/20">{n}</span>
                <h3 className="mt-2 text-xl font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Challenge highlight */}
      <section id="challenge" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 sm:px-6">
        <div className="card relative grid items-center gap-10 overflow-hidden p-8 md:grid-cols-2 md:p-12">
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-violet/25 blur-[100px]" />
          <div className="relative">
            <p className="eyebrow mb-3">Daily community challenge</p>
            <h2 className="text-4xl font-bold">100 push-ups. <br />Everyone. Today.</h2>
            <p className="mt-4 text-muted">A new challenge starts at midnight UTC. Log your reps, watch the live leaderboard move, earn XP and post your proof. Miss a day and the streak resets, so don’t.</p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              {['Live global + friends leaderboard', 'Streaks & badges', 'History calendar'].map((x) => (
                <span key={x} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5"><Check className="h-4 w-4 text-volt-ink" />{x}</span>
              ))}
            </div>
          </div>
          <div className="relative flex justify-center">
            <Ring value={challenge?.participants ? challenge.completions / challenge.participants : 0} size={240} stroke={16}>
              <span className="text-4xl">{challenge?.emoji ?? '🏆'}</span>
              <span className="num mt-1 text-3xl font-bold">{challenge ? challenge.completions + '/' + challenge.participants : '—'}</span>
              <span className="text-xs text-muted">finished today</span>
            </Ring>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-4xl font-bold">Sample athlete stories</h2>
        </div>
        <div className="mt-10 grid gap-4 px-4 sm:px-6 md:mx-auto md:max-w-6xl md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.handle} className="card p-6">
              <blockquote className="text-sm leading-relaxed">“{t.text}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <Avatar name={t.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{t.name}</p>
                  <p className="text-xs text-muted">{t.handle}</p>
                </div>
                <span className="rounded-full bg-surface-2 px-2.5 py-1 text-2xs font-medium text-muted">{t.goal}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24 sm:px-6">
        <div className="text-center">
          <p className="eyebrow mb-3">Pricing</p>
          <h2 className="text-5xl font-bold">Start free.</h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={cx('card relative flex flex-col p-7', p.highlight && 'shadow-glow ring-1 ring-volt/50')}>
              {p.highlight && <span className="absolute -top-3 left-7 rounded-full bg-volt px-3 py-1 text-2xs font-bold uppercase tracking-wider text-volt-fg">Plan preview</span>}
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted">{p.blurb}</p>
              <p className="mt-6 font-display text-4xl font-bold">{p.price}<span className="text-base font-medium text-muted">{p.per}</span></p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-volt-ink" />{f}</li>)}
              </ul>
              {p.name === 'Starter' ? <Link to="/register" className="mt-8"><Button block>{p.cta}</Button></Link> : <p className="mt-8 text-center text-sm text-muted">Preview only · unavailable in this demo</p>}
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 pb-24 sm:px-6">
        <h2 className="text-center text-4xl font-bold">Questions, answered</h2>
        <div className="mt-10 space-y-3">
          {FAQ.map((f, i) => (
            <div key={f.q} className="card overflow-hidden">
              <button className="flex w-full items-center justify-between gap-4 p-5 text-left font-semibold" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                {f.q}
                <ChevronDown className={cx('h-5 w-5 shrink-0 transition-transform', openFaq === i && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {openFaq === i && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <p className="px-5 pb-5 text-sm text-muted">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl bg-volt p-10 text-volt-fg sm:p-16">
          <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-cyan/50 blur-3xl" />
          <h2 className="relative max-w-2xl text-5xl font-bold">Your strongest year starts with one rep.</h2>
          <p className="relative mt-4 max-w-xl font-medium opacity-80">Free forever plan. No credit card. Your personalised program is ready in under a minute.</p>
          <Link to="/register" className="relative mt-8 inline-block">
            <button className="inline-flex h-14 items-center gap-2 rounded-xl bg-[rgb(7,8,10)] px-8 font-semibold text-white transition-transform active:scale-95">
              Create my plan <ArrowRight className="h-5 w-5" />
            </button>
          </Link>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
          <Logo size="sm" />
          <p className="flex items-center gap-2"><Shield className="h-4 w-4" /> Your data is yours. Export or delete it any time.</p>
          <p className="flex items-center gap-2"><HeartPulse className="h-4 w-4" /> Not medical advice. Train safe.</p>
          <p>© {new Date().getFullYear()} FitForge</p>
        </div>
      </footer>
    </div>
  );
}

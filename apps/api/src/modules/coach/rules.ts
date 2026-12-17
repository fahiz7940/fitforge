import type { MealPlanData, WorkoutPlanData } from '../plans/types';

interface Ctx {
  user: { name?: string | null; streak?: { current?: number | null } | null; stats?: { workouts?: number | null } | null } | null;
  profile: unknown;
  nextDay?: number;
  week?: number;
  workout?: WorkoutPlanData;
  meal?: MealPlanData;
}

/**
 * Offline coach used when no AI key is configured. Pattern-matches common questions and answers using the
 * athlete's own plan numbers, so it still feels personal.
 */
export function ruleBasedReply(message: string, ctx: Ctx): string {
  const m = message.toLowerCase();
  const name = ctx.user?.name?.split(' ')[0] ?? 'there';
  const t = ctx.meal?.targets;
  const today = ctx.workout?.weeks[ctx.week ?? 0]?.days[ctx.nextDay ?? 0];

  if (/pain|hurt|injur|sharp|dizz|chest|faint|numb/.test(m))
    return `I'm sorry you're dealing with that, ${name}. Sharp pain, dizziness, chest discomfort or numbness are signals to stop training and talk to a doctor or physiotherapist, not something to push through. Once you're cleared, open your plan and use "Swap exercise" to replace anything that aggravates it.`;
  if (/protein/.test(m))
    return t
      ? `Your daily protein target is **${t.protein} g**. Spread it across your meals (about ${Math.round(t.protein / 4)} g each) and include a protein source at every meal: eggs, Greek yogurt, chicken, fish, tofu, lentils or a shake.`
      : 'Aim for about 1.6–2.2 g of protein per kg of bodyweight per day, spread over 3–5 meals. Generate your meal plan to get an exact target.';
  if (/calor|kcal|eat|diet|macro|carb|fat/.test(m))
    return t
      ? `Your targets: **${t.kcal} kcal**, ${t.protein} g protein, ${t.carbs} g carbs, ${t.fat} g fat. Hit protein first, keep calories within ±100 kcal, and let carbs and fat flex day to day. Your weekly check-in will adjust these from your weight trend.`
      : "Finish onboarding and generate your meal plan. I'll calculate your exact calories and macros from your body stats and goal.";
  if (/today|what.*(train|workout|do)|session|workout/.test(m) && !/sore|recover|swap|alternative|replace|water|streak|sleep/.test(m))
    return today
      ? `Your next session is **${today.title}** (${today.focus}), about ${today.estMin} min:\n${today.exercises.map((e) => `• ${e.name}: ${e.sets}×${e.reps} @ RPE ${e.rpe}`).join('\n')}\nWarm up first, then log every set so I can track your PRs.`
      : 'Generate your workout plan from the Plans tab and I will tell you exactly what to train each day.';
  if (/sore|doms|recover|rest day|tired|fatigue/.test(m))
    return 'Muscle soreness is normal for 24–72 hours, especially when a program is new. To recover faster: sleep 7–9 h, get your protein in, take a 20–30 min walk and do some light mobility. If you are still wrecked after 3+ days, ease the intensity in your weekly check-in.';
  if (/plateau|stuck|not (losing|gaining)|stall/.test(m))
    return "Plateaus happen. Check three things: 1) you're logging food accurately, 2) you're sleeping 7+ hours, 3) your weight trend over 2 weeks, not day to day. Then do your **weekly check-in**. It adjusts your calories by 100–150 kcal from your real data.";
  if (/swap|replace|alternative|substitut|instead/.test(m))
    return 'Open your plan, tap an exercise and hit **Swap**. Each one lists 2–3 alternatives that match your equipment and avoid your injury areas. The swap applies to every week of the block.';
  if (/water|hydrat/.test(m))
    return t ? `Aim for about **${(t.waterMl / 1000).toFixed(1)} L** of water a day, plus 500 ml for every hour of training. Use the water tracker on the Nutrition tab, and hitting your goal earns XP.` : 'Aim for roughly 35 ml per kg of bodyweight daily, more when training or in the heat.';
  if (/streak|motivat|lazy|skip/.test(m))
    return `You're on a ${ctx.user?.streak?.current ?? 0}-day streak with ${ctx.user?.stats?.workouts ?? 0} workouts logged. On low-motivation days, commit to just the warm-up. Most of the time you'll finish the session. Today's community challenge is also a quick way to keep the streak alive.`;
  if (/sleep/.test(m))
    return 'Sleep is your best legal performance enhancer. Aim for 7–9 hours, keep a consistent bedtime, cut caffeine after 2 pm and keep the room cool and dark. Under 6 hours slows muscle gain and makes cravings worse.';
  if (/\b(hi|hello|hey|yo)\b/.test(m))
    return `Hey ${name}! 👋 Ask me about today's workout, your macros, swapping exercises, recovery or how to break a plateau.`;
  return `Good question, ${name}. I can help with your workout plan, calories and macros, swaps, recovery, sleep and motivation. Try asking "What should I train today?" or "How much protein do I need?".`;
}

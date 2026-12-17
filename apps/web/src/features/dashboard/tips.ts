/** Rotating daily tips shown on the dashboard. */
const TIPS = [
  'Protein at every meal makes hitting your daily target effortless.',
  'Sleep is when you grow. Aim for 7–9 hours tonight.',
  'Log every set. Data is how your plan gets smarter.',
  'A 10-minute walk after meals helps digestion and recovery.',
  'Leave 1–2 reps in the tank on most sets. Consistency beats grinding.',
  'Hydrate early: drink a big glass of water as soon as you wake up.',
  'Missed a day? Never miss two. The streak resets, your progress does not.',
];
export const tipOfTheDay = () => TIPS[Math.floor(Date.now() / 86400000) % TIPS.length];

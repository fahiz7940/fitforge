/** Display helpers for training data. */
export const PATTERN_LABEL: Record<string, string> = {
  squat: 'Squat', hinge: 'Hinge', hip_thrust: 'Glutes', lunge: 'Single-leg', h_push: 'Push', v_push: 'Overhead', h_pull: 'Row',
  v_pull: 'Pull-down', chest_fly: 'Chest', dip: 'Dip', lateral: 'Delts', rear_delt: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  quad_iso: 'Quads', ham_iso: 'Hamstrings', glute_iso: 'Glutes', calves: 'Calves', core: 'Core', conditioning: 'Conditioning', skill: 'Skill',
};

export function restLabel(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}:${String(s).padStart(2, '0')}` : `${m} min`;
}

/** First number in a rep range string ("6-8" → 6, "30s" → 30). */
export const repTarget = (reps: string) => Number(reps.match(/\d+/)?.[0] ?? 8);

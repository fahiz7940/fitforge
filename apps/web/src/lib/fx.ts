import confetti from 'canvas-confetti';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Haptic-style tap (where supported). */
export function haptic(ms: number | number[] = 12) {
  if (reduced()) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}

/** Celebration burst in brand colours. Respects reduced-motion. */
export function celebrate(intensity: 'small' | 'big' = 'big') {
  if (reduced()) return;
  const colors = ['#C8FF3D', '#22D3EE', '#8B5CF6', '#FFFFFF'];
  if (intensity === 'small') {
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 }, colors, scalar: 0.9 });
    return;
  }
  const end = Date.now() + 900;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, colors });
    confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  haptic([20, 40, 20]);
}

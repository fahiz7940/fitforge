/**
 * Curated exercise library. The AI may only choose exercises from this list, which keeps names consistent for
 * PR tracking, charts and substitutions.
 *
 * eq = minimum equipment class: bw (bodyweight), db (dumbbells), home (bench/bands/pull-up bar), gym (barbell/cable/machines)
 * avoid = injury tags this exercise loads heavily.
 */
export type Pattern =
  | 'squat' | 'hinge' | 'hip_thrust' | 'lunge' | 'h_push' | 'v_push' | 'h_pull' | 'v_pull' | 'chest_fly' | 'dip'
  | 'lateral' | 'rear_delt' | 'biceps' | 'triceps' | 'quad_iso' | 'ham_iso' | 'glute_iso' | 'calves' | 'core'
  | 'conditioning' | 'skill';

export type EqClass = 'bw' | 'db' | 'home' | 'gym';

export interface Exercise {
  name: string;
  pattern: Pattern;
  eq: EqClass;
  avoid: string[];
  compound: boolean;
  cue: string;
}

const E = (name: string, pattern: Pattern, eq: EqClass, avoid: string, compound: boolean, cue: string): Exercise => ({
  name, pattern, eq, avoid: avoid ? avoid.split(',') : [], compound, cue,
});

export const EXERCISES: Exercise[] = [
  // Squat
  E('Barbell Back Squat', 'squat', 'gym', 'knee,spine', true, 'Brace hard, knees track over toes, hit depth with a neutral spine.'),
  E('Hack Squat', 'squat', 'gym', 'knee', true, 'Feet mid-platform, control the descent, drive through the whole foot.'),
  E('Leg Press', 'squat', 'gym', 'knee', true, 'Lower back stays glued to the pad, full controlled range.'),
  E('Goblet Squat', 'squat', 'db', 'knee', true, 'Hold the dumbbell high at the chest, sit between your hips, stay tall.'),
  E('Box Squat', 'squat', 'bw', '', true, 'Sit back to a box or bench, pause lightly, stand up powerfully.'),
  E('Bodyweight Squat', 'squat', 'bw', 'knee', true, 'Arms forward for balance, slow 3-second lowering.'),
  // Hinge
  E('Conventional Deadlift', 'hinge', 'gym', 'spine', true, 'Bar over mid-foot, lats tight, push the floor away.'),
  E('Trap Bar Deadlift', 'hinge', 'gym', 'spine', true, 'Stand tall inside the bar, hips and chest rise together.'),
  E('Romanian Deadlift', 'hinge', 'gym', 'spine', true, 'Soft knees, push hips back until hamstrings stretch, bar close.'),
  E('Dumbbell Romanian Deadlift', 'hinge', 'db', 'spine', true, 'Hinge at the hips, dumbbells slide down the thighs.'),
  E('Single-Leg Romanian Deadlift', 'hinge', 'db', '', false, 'Square hips, reach back with the free leg, slow and controlled.'),
  E('Back Extension', 'hinge', 'gym', 'spine', false, 'Round-free hinge, squeeze glutes at the top, no hyperextension.'),
  E('Glute Bridge', 'hinge', 'bw', '', false, 'Ribs down, drive through heels, 1-second squeeze at the top.'),
  // Hip thrust
  E('Barbell Hip Thrust', 'hip_thrust', 'gym', '', true, 'Upper back on bench, chin tucked, full hip lockout.'),
  E('Dumbbell Hip Thrust', 'hip_thrust', 'home', '', true, 'Dumbbell on hips, shins vertical at the top, pause 1s.'),
  E('Single-Leg Glute Bridge', 'hip_thrust', 'bw', '', false, 'Keep the pelvis level, drive through the planted heel.'),
  // Lunge
  E('Bulgarian Split Squat', 'lunge', 'db', 'knee', true, 'Rear foot on bench, torso slightly forward for glutes.'),
  E('Walking Lunge', 'lunge', 'db', 'knee', true, 'Long steps, back knee kisses the floor, stay tall.'),
  E('Reverse Lunge', 'lunge', 'bw', '', true, 'Step back, front shin vertical, push through the front heel.'),
  E('Step-Up', 'lunge', 'db', '', true, 'Whole foot on the box, no push-off from the back leg.'),
  E('Lateral Lunge', 'lunge', 'bw', 'knee', false, 'Sit into one hip, other leg straight, chest proud.'),
  // Horizontal push
  E('Barbell Bench Press', 'h_push', 'gym', 'shoulder', true, 'Shoulder blades pinned, bar to lower chest, leg drive.'),
  E('Machine Chest Press', 'h_push', 'gym', '', true, 'Handles at mid-chest, full stretch, smooth press.'),
  E('Dumbbell Bench Press', 'h_push', 'home', 'shoulder', true, 'Elbows ~45°, deep stretch, press up and slightly in.'),
  E('Incline Dumbbell Press', 'h_push', 'home', 'shoulder', true, '30° bench, upper chest focus, control the bottom.'),
  E('Dumbbell Floor Press', 'h_push', 'db', '', true, 'Triceps touch the floor briefly, press without bouncing.'),
  E('Push-Up', 'h_push', 'bw', 'wrist', true, 'Plank-tight body, chest to fist height from the floor.'),
  E('Incline Push-Up', 'h_push', 'bw', '', true, 'Hands on a bench or counter, full range, body straight.'),
  // Vertical push
  E('Overhead Press', 'v_push', 'gym', 'shoulder,spine', true, 'Glutes tight, press the bar in a straight line, head through.'),
  E('Landmine Press', 'v_push', 'gym', '', true, 'Shoulder-friendly angle, press up and forward.'),
  E('Seated Dumbbell Shoulder Press', 'v_push', 'db', 'shoulder', true, 'Back supported, dumbbells finish above shoulders.'),
  E('Arnold Press', 'v_push', 'db', 'shoulder', true, 'Rotate palms out as you press, slow return.'),
  E('Pike Push-Up', 'v_push', 'bw', 'shoulder,wrist', true, 'Hips high, head travels in front of the hands.'),
  // Horizontal pull
  E('Barbell Row', 'h_pull', 'gym', 'spine', true, 'Hinged torso, pull to the belly button, no jerking.'),
  E('Seated Cable Row', 'h_pull', 'gym', '', true, 'Chest up, drive elbows back, squeeze shoulder blades.'),
  E('Chest-Supported Dumbbell Row', 'h_pull', 'home', '', true, 'Chest on incline bench, row to hips, pause.'),
  E('One-Arm Dumbbell Row', 'h_pull', 'db', '', true, 'Flat back, row toward the hip, full stretch at the bottom.'),
  E('Inverted Row', 'h_pull', 'bw', '', true, 'Under a sturdy table or bar, body straight, chest to bar.'),
  // Vertical pull
  E('Pull-Up', 'v_pull', 'home', 'shoulder,elbow', true, 'Full hang, pull chest to the bar, control down.'),
  E('Chin-Up', 'v_pull', 'home', 'elbow', true, 'Palms facing you, lead with the chest.'),
  E('Lat Pulldown', 'v_pull', 'gym', '', true, 'Slight lean back, pull to upper chest, elbows down and in.'),
  E('Assisted Pull-Up', 'v_pull', 'gym', '', true, 'Use enough assistance for clean reps.'),
  E('Band Lat Pulldown', 'v_pull', 'home', '', true, 'Anchor the band high, pull elbows to your sides.'),
  E('Doorframe Row', 'v_pull', 'bw', '', false, 'Hold a sturdy doorframe, lean back, pull with your back.'),
  // Isolation
  E('Cable Fly', 'chest_fly', 'gym', '', false, 'Slight elbow bend, hug a tree, squeeze at the middle.'),
  E('Pec Deck', 'chest_fly', 'gym', '', false, 'Elbows soft, deep stretch, controlled squeeze.'),
  E('Dumbbell Fly', 'chest_fly', 'home', 'shoulder', false, 'Wide arc, stop at a comfortable stretch.'),
  E('Wide Push-Up', 'chest_fly', 'bw', 'wrist', false, 'Hands wider than shoulders, slow eccentric.'),
  E('Parallel Bar Dip', 'dip', 'home', 'shoulder,elbow', true, 'Slight forward lean, shoulders down, elbows back.'),
  E('Bench Dip', 'dip', 'bw', 'shoulder', false, 'Hands on bench, elbows track back, shallow if shoulders complain.'),
  E('Dumbbell Lateral Raise', 'lateral', 'db', '', false, 'Lead with elbows, raise to shoulder height, no swinging.'),
  E('Cable Lateral Raise', 'lateral', 'gym', '', false, 'Cable behind you, constant tension, slow lowering.'),
  E('Band Lateral Raise', 'lateral', 'home', '', false, 'Stand on band, lift out to the sides, pause at top.'),
  E('Face Pull', 'rear_delt', 'gym', '', false, 'Rope to forehead, elbows high, rotate thumbs back.'),
  E('Reverse Dumbbell Fly', 'rear_delt', 'db', '', false, 'Hinge forward, lift wide with soft elbows.'),
  E('Band Pull-Apart', 'rear_delt', 'home', '', false, 'Arms straight, pull band to chest, squeeze back.'),
  E('Prone Y-T-W Raise', 'rear_delt', 'bw', '', false, 'Face down, lift arms through Y, T and W shapes.'),
  E('Barbell Curl', 'biceps', 'gym', 'elbow', false, 'Elbows pinned, full extension, no hip swing.'),
  E('Cable Curl', 'biceps', 'gym', '', false, 'Constant tension, squeeze at the top.'),
  E('Dumbbell Curl', 'biceps', 'db', '', false, 'Supinate as you curl, slow 3-second lowering.'),
  E('Hammer Curl', 'biceps', 'db', '', false, 'Neutral grip, elbows still, builds forearms too.'),
  E('Towel Isometric Curl', 'biceps', 'bw', '', false, 'Stand on a towel, curl hard against it for 20-30s.'),
  E('Cable Pushdown', 'triceps', 'gym', '', false, 'Elbows at sides, lock out fully, control up.'),
  E('Overhead Dumbbell Extension', 'triceps', 'db', 'elbow', false, 'Elbows forward, deep stretch behind the head.'),
  E('Skull Crusher', 'triceps', 'home', 'elbow', false, 'Lower to forehead or behind head, elbows still.'),
  E('Close-Grip Push-Up', 'triceps', 'bw', 'wrist', false, 'Hands under shoulders, elbows brush ribs.'),
  E('Leg Extension', 'quad_iso', 'gym', 'knee', false, 'Pause at full extension, slow lowering.'),
  E('Wall Sit', 'quad_iso', 'bw', '', false, 'Thighs parallel, back flat on the wall, breathe.'),
  E('Lying Leg Curl', 'ham_iso', 'gym', '', false, 'Hips down, curl heels to glutes, slow return.'),
  E('Seated Leg Curl', 'ham_iso', 'gym', '', false, 'Lean forward slightly for a deeper stretch.'),
  E('Slider Leg Curl', 'ham_iso', 'bw', '', false, 'Bridge up, slide heels in and out under control.'),
  E('Nordic Curl', 'ham_iso', 'bw', 'knee', false, 'Anchor feet, lower as slowly as possible.'),
  E('Cable Glute Kickback', 'glute_iso', 'gym', '', false, 'Slight forward lean, kick back and up, squeeze.'),
  E('Hip Abduction Machine', 'glute_iso', 'gym', '', false, 'Lean forward slightly, push knees out, pause.'),
  E('Banded Lateral Walk', 'glute_iso', 'home', '', false, 'Band above knees, quarter squat, small steps.'),
  E('Frog Pump', 'glute_iso', 'bw', '', false, 'Soles together, drive hips up, fast squeeze.'),
  E('Fire Hydrant', 'glute_iso', 'bw', 'hip', false, 'On all fours, lift knee out to the side, hips level.'),
  E('Standing Calf Raise', 'calves', 'bw', 'ankle', false, 'Full stretch at the bottom, 1s pause at the top.'),
  E('Dumbbell Calf Raise', 'calves', 'db', 'ankle', false, 'Toes on a step, slow and full range.'),
  E('Seated Calf Raise', 'calves', 'gym', '', false, 'Knees bent, controlled reps, deep stretch.'),
  // Core
  E('Plank', 'core', 'bw', '', false, 'Squeeze glutes and quads, ribs down, breathe.'),
  E('Dead Bug', 'core', 'bw', '', false, 'Lower back pressed down, opposite arm and leg extend.'),
  E('Side Plank', 'core', 'bw', 'shoulder', false, 'Stack hips, straight line from head to heels.'),
  E('Hollow Body Hold', 'core', 'bw', '', false, 'Lower back flat, arms and legs long.'),
  E('Hanging Leg Raise', 'core', 'home', 'shoulder', false, 'No swinging, curl the pelvis up.'),
  E('Pallof Press', 'core', 'home', '', false, 'Resist rotation, press out and hold 2s.'),
  E('Cable Crunch', 'core', 'gym', 'spine', false, 'Crunch ribs toward hips, not a hip hinge.'),
  E('Ab Wheel Rollout', 'core', 'home', 'spine', false, 'Hips tucked, roll out only as far as you can control.'),
  // Conditioning
  E('Rower Intervals', 'conditioning', 'gym', '', false, '8 x 30s hard / 60s easy. Legs, then hips, then arms.'),
  E('Assault Bike Sprints', 'conditioning', 'gym', '', false, '10 x 15s all-out / 45s easy.'),
  E('Incline Treadmill Walk', 'conditioning', 'gym', '', false, '12-15 min at 10-12% incline, steady pace.'),
  E('Jump Rope', 'conditioning', 'bw', 'ankle,knee', false, '10 x 45s on / 15s off, light on the toes.'),
  E('Brisk Walk Intervals', 'conditioning', 'bw', '', false, '15 min: 2 min brisk / 1 min easy.'),
  E('Burpees', 'conditioning', 'bw', 'knee,wrist', false, 'EMOM 10 min: 8-12 burpees per minute.'),
  E('Mountain Climbers', 'conditioning', 'bw', 'wrist', false, '6 rounds of 30s on / 30s off, hips level.'),
  // Calisthenics skills
  E('Pull-Up Negative', 'skill', 'home', 'elbow', true, 'Jump to the top, lower for 5 seconds.'),
  E('L-Sit Progression', 'skill', 'home', 'wrist', false, 'Tuck or full L on parallettes or the floor, 10-20s.'),
  E('Wall Handstand Hold', 'skill', 'bw', 'shoulder,wrist,neck', false, 'Chest to wall, arms locked, push tall, 20-40s.'),
  E('Pistol Squat Progression', 'skill', 'bw', 'knee', true, 'Single-leg squat to a box, lower the box over time.'),
  E('Archer Push-Up', 'skill', 'bw', 'wrist,shoulder', true, 'Shift weight to one arm, the other stays straight.'),
];

export const EXERCISE_MAP = new Map(EXERCISES.map((e) => [e.name.toLowerCase(), e]));

const SETUP_CLASSES: Record<string, EqClass[]> = {
  gym: ['bw', 'db', 'home', 'gym'],
  home: ['bw', 'db', 'home'],
  dumbbells: ['bw', 'db'],
  bodyweight: ['bw'],
};

/** Exercises usable with this equipment setup and not loading any of the injury tags. */
export function availableExercises(equipment: string, avoidTags: string[]): Exercise[] {
  const classes = SETUP_CLASSES[equipment] ?? SETUP_CLASSES.gym;
  return EXERCISES.filter((e) => classes.includes(e.eq) && !e.avoid.some((t) => avoidTags.includes(t)));
}

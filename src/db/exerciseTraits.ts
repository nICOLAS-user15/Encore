import type { Exercise, ExerciseTraits, MuscleGroup } from './types'

/*
 * What each library exercise is, beyond its main muscle (see `ExerciseTraits`). By id, apart
 * from the names in seed.ts, because the original list there is frozen (migration v2).
 * Changing a line reaches every device at its next launch (`refreshExerciseTraits`).
 *
 * How `doubleLoad` was decided (the author logs ONE dumbbell, and ONE side of plate-loaded
 * machines): two dumbbells, two separate pulleys, one limb at a time and plate-loaded
 * machines are `true`; a barbell (logged with the bar), a weight stack and one dumbbell
 * held with both hands are not.
 */

function traits(
  secondaryMuscles: MuscleGroup[],
  rest: Partial<Omit<ExerciseTraits, 'secondaryMuscles'>> = {},
): ExerciseTraits {
  return {
    secondaryMuscles,
    measure: 'reps',
    loadType: 'external',
    bodyweightShare: 0,
    doubleLoad: false,
    ...rest,
  }
}

// One exercise per line, like the table in seed.ts.
// prettier-ignore
export const LIBRARY_TRAITS: Readonly<Record<string, ExerciseTraits>> = {
  'd583a392-b227-4970-a6ff-07c929916fd3': traits(['triceps', 'shoulders']), // Bench Press
  'a622af38-a710-488e-b39e-8c595b5b3a3e': traits(['shoulders', 'triceps'], { doubleLoad: true }), // Incline Dumbbell Bench Press
  'eccbc03e-9ee3-40f0-a9ae-545585464188': traits([]), // Fly Machine
  '3476e4b6-7431-46ce-b50e-c654cd9fe413': traits(['triceps', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0.65 }), // Push-up
  '25040dfc-6e71-42e6-bf59-60592896dfa8': traits(['glutes', 'hamstrings', 'traps', 'forearms']), // Deadlift
  '5288f16c-a4e3-4624-92c7-af4a86a9106e': traits(['biceps']), // Barbell Row
  '5cddea39-1d2a-4db6-8948-c7cbb9ce5b0f': traits(['biceps']), // Lat Pulldown
  '5767b536-3667-4f49-87b6-c6e82876c3e8': traits(['biceps'], { loadType: 'bodyweight', bodyweightShare: 1 }), // Pull-up
  '70ccae95-b924-473c-ba5d-f065a95bb0e6': traits(['biceps']), // Seated Cable Row
  'b238da7f-84bd-4597-8ae5-ef944327ade3': traits(['triceps']), // Overhead Press
  '0a83f5f4-4394-41e2-9b53-70808a35693e': traits([], { doubleLoad: true }), // Lateral Raises (dumbbells)
  'b49b53af-e001-4e85-a981-78184eb3ff35': traits([]), // Barbell Curl
  '3033c08e-bb9d-4b1b-8a62-f156a57d66c7': traits(['forearms'], { doubleLoad: true }), // Hammer Curl
  '582071f6-194d-48c9-b94e-444f69374975': traits([]), // Cable Triceps Pushdown
  '77b45908-566a-4f7f-b5ad-3fffc14d9856': traits([]), // Skull Crusher
  '521f85a1-bb9e-4e65-a62a-af68f1df421f': traits(['chest', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 1 }), // Dips
  'd83ca170-a96a-4895-b7ee-9f9957f035d2': traits(['glutes', 'adductors']), // Squats
  '0f4b184d-9b1c-4a8a-8d0a-11bf5c0ac5b4': traits(['glutes'], { doubleLoad: true }), // Leg Press 45°
  'e335814f-b2d5-4028-9af2-259a116840f9': traits([]), // Leg Extensions
  '9da25964-9985-4b1b-8a84-855fd55f1a08': traits(['glutes']), // Stiff-Leg Deadlift
  '1b6f3b32-0bce-4d37-86ec-8fef101845c7': traits([]), // Leg Curl Machine
  '2edf3dbe-5a3c-40bb-9a80-5cf171da8c48': traits(['hamstrings']), // Hip Thrust
  '76852518-5cd5-4585-9079-8e06cdc47e3c': traits([]), // Calf Raises (standing)
  'b5f7016e-4be7-4632-b312-f5de2fb017fd': traits([], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Plank
  'ef4343bb-ffb2-4c16-b267-126b9534442e': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Crunch
  'aee18d73-1f6c-4568-90b7-e4917281659f': traits(['shoulders', 'triceps']), // Incline Bench Press
  'd72ef0e8-d942-4980-92ce-1b31d41f8c67': traits(['triceps']), // Decline Bench Press
  '5f382664-7dd5-46b5-b88b-79e742fd06d1': traits(['triceps', 'shoulders'], { doubleLoad: true }), // Dumbbell Bench Press
  'a5a0e43c-ee0c-46c2-a5bd-1e83d66eeb3c': traits(['triceps', 'shoulders']), // Chest Press Machine
  'f5480e76-c1da-4c45-96f6-23de628b278e': traits(['shoulders', 'triceps']), // Incline Chest Press Machine
  '3a75b301-ff21-4bf5-ab7f-f16de42cd6c5': traits(['triceps', 'shoulders'], { doubleLoad: true }), // Smith Machine Bench Press
  '9c407137-217d-4869-8483-d748be7d461f': traits([], { doubleLoad: true }), // Dumbbell Fly
  '2d799026-23c1-4cc8-9bf1-b426b4770edd': traits(['shoulders'], { doubleLoad: true }), // Incline Dumbbell Fly
  'dafbc67e-f391-4c59-8387-51aa987c4c9f': traits([], { doubleLoad: true }), // Cable Crossover
  'f575fda0-9472-4d39-a0d3-6f02c89b10a6': traits(['shoulders'], { doubleLoad: true }), // Low-to-High Cable Fly
  '4adb3bf2-21b4-42e5-9b11-3dcb70e416fa': traits(['back']), // Dumbbell Pullover
  '89f26fde-6ce5-40e7-96bc-d4e6afcf8efc': traits(['biceps']), // Triangle Lat Pulldown
  '8fe5c73a-8791-431c-ac12-e5819988e3ee': traits(['biceps']), // Reverse-Grip Lat Pulldown
  '12002bef-7553-4dba-a624-994b0a22786d': traits([]), // Straight-Arm Pulldown
  'd77ae54e-616d-49b9-84d6-94c396d6262b': traits(['biceps']), // T-Bar Row
  '27308cd4-6cf1-4e9d-affe-21c95e42641a': traits(['biceps'], { doubleLoad: true }), // One-Arm Dumbbell Row
  'f766f061-4a7c-4ee9-be29-142a3c28c793': traits(['biceps']), // Machine Row
  '81d1a72a-c0d7-44dc-91ec-42314377d551': traits(['biceps']), // Machine Lat Pulldown
  '635b5f61-d48d-46cc-b5ed-4e0435133558': traits(['biceps'], { loadType: 'bodyweight', bodyweightShare: 1 }), // Chin-up
  'c90b3ea9-95d1-4c63-88e6-2e62c4fb1940': traits(['glutes', 'hamstrings'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Back Extensions
  '725dd439-48ff-4494-8fd3-70b2e78c5af2': traits(['forearms'], { doubleLoad: true }), // Dumbbell Shrug
  'dfc943fb-242e-4896-9e4c-8bc48cca7dd0': traits(['triceps'], { doubleLoad: true }), // Dumbbell Shoulder Press
  'f2d4f167-0b44-4d10-9814-32ab5c199aed': traits(['triceps']), // Shoulder Press Machine
  'b3980f42-16cb-49c1-835e-f7ebabb55488': traits(['triceps'], { doubleLoad: true }), // Arnold Press
  'a27f3818-b347-4fa1-9fbb-b0b8194f04ef': traits([], { doubleLoad: true }), // Cable Lateral Raises
  'c103b208-23b6-43d1-93aa-e70e9787d1cd': traits([]), // Lateral Raise Machine
  '8165e0f5-dfeb-43b6-b647-65f4c587762b': traits([], { doubleLoad: true }), // Front Raises
  'b0f757ba-6181-4365-ac2d-6fd0d817a662': traits([]), // Reverse Fly Machine
  '1feed88c-1376-4147-9889-124e9477346a': traits([], { doubleLoad: true }), // Reverse Dumbbell Fly
  '2a7daf92-b906-46fc-994f-bfab5ac6e8cd': traits(['traps']), // Face Pull
  '19dead17-4106-459a-99ce-6cdc60e5ba32': traits(['traps']), // Upright Row
  '4e5d6b87-3734-42c8-b57a-53ef7ee898c2': traits([], { doubleLoad: true }), // Alternating Dumbbell Curl
  'ff9eafae-33c9-41d2-ab2a-59b4cc3240f5': traits([], { doubleLoad: true }), // Curls 45°
  '52277721-e870-46ee-a609-9dc58f837228': traits([]), // EZ-Bar Curl
  '29c3c19a-8497-4dcb-8a44-6e7a1ec3c119': traits([]), // EZ-Bar Preacher Curl
  '270e767f-2ba1-4c5c-bd91-114dac5ef29c': traits([]), // Scott Curl Machine
  '2f8622c7-d00b-4c90-bfcd-36554202a19f': traits([], { doubleLoad: true }), // Concentration Curl
  'a1ed8737-0de8-4a00-ba7e-a55d20b5257b': traits([]), // Cable Curl
  '93530056-c53b-4364-aa1e-13bf4679f726': traits(['forearms']), // Rope Hammer Curl
  '014ff5e5-ec9f-46cc-a993-c747476950dc': traits([]), // Rope Pushdown
  '7e4c27c6-a239-492b-ae6e-4a288e208d43': traits([]), // French Triceps (rope)
  '2ebd4a81-0a89-4a2b-b585-99ebcc9881e5': traits([]), // Overhead Dumbbell Extension
  '9df22a6d-2721-4ffd-aa9e-d8bbb2d57017': traits([], { doubleLoad: true }), // Triceps Kickback
  'cab21a0e-1632-4cf3-b801-a15227f3ac33': traits(['chest', 'shoulders']), // Close-Grip Bench Press
  'a46b768a-2207-418c-b3d1-0ec86aad9cd3': traits(['chest']), // Triceps Dip Machine
  'fa81a354-7c41-4b4a-853d-9579b8709148': traits(['chest', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Bench Dips
  '02d86c23-9f8e-40e2-901b-78991af0f2a6': traits(['glutes'], { doubleLoad: true }), // Pendulum / Hack Squat
  'efd93151-8fcb-47d5-aa56-413587294bb8': traits(['glutes'], { doubleLoad: true }), // Unilateral Leg Press
  'b1899f84-e157-4764-94eb-1e3ca9bec531': traits(['glutes']), // Horizontal Leg Press
  '98c249d7-bd7a-4fba-bf54-672854eb0003': traits(['glutes', 'adductors'], { doubleLoad: true }), // Smith Machine Squat
  '6c66257c-52dc-439c-bbe3-5f4b476e87b2': traits(['glutes']), // Front Squat
  'e2693e30-d085-4e83-b108-248ea6b4bbe7': traits(['glutes', 'adductors'], { doubleLoad: true }), // Bulgarian Split Squat
  'e03ea205-bedb-4b85-8659-19f81c528fd6': traits(['glutes', 'adductors'], { doubleLoad: true }), // Dumbbell Lunges
  'eb658e68-5211-4b37-9ca9-375fb1e04c45': traits(['glutes', 'adductors']), // Goblet Squat
  'd23b61e8-70b3-44c7-a268-e471a0950897': traits([]), // Hip Adduction Machine
  'c908bf0c-8e2e-49f1-a9db-3601e9407f81': traits(['glutes']), // Romanian Deadlift
  '4060d00f-c826-4fd1-bfca-7220f4fef219': traits(['glutes'], { doubleLoad: true }), // RDL (dumbbells)
  'e2d12654-e5db-4aea-b3d1-d005e806d4b4': traits([]), // Seated Leg Curl
  '7fd466e8-3a82-4b26-aa67-9c89157604d7': traits([], { doubleLoad: true }), // Standing Leg Curl
  'ebfea39b-0245-4898-8903-9b6d6008dd1c': traits(['glutes', 'back']), // Good Morning
  '768b3d09-32a1-4cde-9b1d-4811f51bcf35': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Nordic Curl
  '03294142-44ff-4d08-bda2-47607bd5262a': traits(['hamstrings'], { doubleLoad: true }), // Hip Thrust Machine
  '73aec486-d10b-489b-9499-dfb3acfbd82a': traits(['hamstrings'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Glute Bridge
  'e1d4fcd9-221f-4408-8ad5-af331b6f5ce0': traits([]), // Hip Abduction Machine
  '8fbad080-96c0-4c36-b567-126ed13af8db': traits([], { doubleLoad: true }), // Cable Glute Kickback
  'c8bf1a16-14a9-4eb0-9ccd-39187e9218e2': traits([], { doubleLoad: true }), // Glute Kickback Machine
  'b250954f-c344-460b-8310-15fce5880f23': traits(['adductors', 'hamstrings', 'quads', 'back']), // Sumo Deadlift
  'b8de86a3-f04a-40ac-b713-dd7d673974db': traits(['hamstrings']), // Kettlebell Swing
  '497b0419-7734-497e-a5ee-ea80a66063f3': traits([]), // Calf Raises (seated)
  '8d7de7f6-c6de-48ac-8579-0d46ef7db24a': traits([], { doubleLoad: true }), // Leg Press Calf Raises
  '4fb9f853-28d2-4d35-bb98-b329d071aa1f': traits([], { doubleLoad: true }), // Single-Leg Calf Raise
  '11446671-d54a-409f-8054-b4b55b23d0af': traits([]), // Abs Machine
  '98055ef9-4e27-46bd-b57d-ce0874d27b2f': traits([]), // Cable Crunch
  'd6f87811-869d-4d76-8762-fd0556ee5bc6': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Hanging Leg Raise
  '535b9c3b-9d2d-4f22-8e3c-824535634026': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Lying Leg Raise
  'cf54a3fd-bd6a-4f48-a9dc-68e55c30a3e8': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Bicycle Crunch
  '649466c2-d9e3-4843-90c2-5733d3b75b08': traits([], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Side Plank
  '9df71f4e-6b3c-4533-aa56-52572e50c742': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Ab Wheel Rollout
  '98165759-8661-4be9-b306-730762adbce6': traits([], { doubleLoad: true }), // Pallof Press
  '1000d692-94d1-442d-82e0-866635900983': traits([]), // Barbell Wrist Curl
  '3300825f-f810-4f51-b6d4-d5279ae420b6': traits([]), // Reverse Barbell Wrist Curl
  '6307ee40-d08f-4567-bfc3-ddda628f0c85': traits(['biceps']), // Reverse Barbell Curl
}

/**
 * The traits of an exercise (`undefined` = not found: plain load × reps), with defaults for
 * a user exercise never classified: only the main muscle, repetitions, and what the equipment says (dumbbells are logged one by one;
 * body weight is not added to the volume until someone says how much of it is lifted).
 */
export function traitsOf(
  exercise: Pick<Exercise, 'muscleGroup' | 'equipment' | 'traits'> | undefined,
): ExerciseTraits {
  if (!exercise) {
    return traits([])
  }
  if (!exercise.traits) {
    return traits([], {
      loadType: exercise.equipment === 'bodyweight' ? 'bodyweight' : 'external',
      doubleLoad: exercise.equipment === 'dumbbell',
    })
  }
  // The main muscle may have been changed later to one that was secondary: never both.
  return {
    ...exercise.traits,
    secondaryMuscles: exercise.traits.secondaryMuscles.filter(
      (muscle) => muscle !== exercise.muscleGroup,
    ),
  }
}

/** In an assisted exercise the load is HELP: the less of it, the harder the set. */
export function isAssisted(traits: Pick<ExerciseTraits, 'loadType'>): boolean {
  return traits.loadType === 'assisted'
}

/**
 * Whether a warm-up (a lighter set of reps) makes sense: not in a timed exercise, and not
 * in an assisted one, where "half the load" would be half the help, so a HARDER set.
 */
export function canWarmUp(traits: Pick<ExerciseTraits, 'loadType' | 'measure'>): boolean {
  return traits.measure === 'reps' && !isAssisted(traits)
}

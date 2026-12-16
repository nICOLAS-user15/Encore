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
  // Added in 1.3.0
  '80eac60a-17ca-49c5-855c-8160fc2e44bf': traits(['shoulders', 'triceps'], { doubleLoad: true }), // Incline Smith Machine Press
  '01711690-31f7-4270-bd62-ef6290832b4a': traits(['triceps'], { doubleLoad: true }), // Decline Dumbbell Bench Press
  '2d738ada-8e36-4e90-a2ef-b13746132ef6': traits(['triceps', 'shoulders'], { doubleLoad: true }), // Plate-Loaded Chest Press
  '3da5be21-f826-4363-944a-cee6045297af': traits(['shoulders', 'triceps'], { doubleLoad: true }), // Plate-Loaded Incline Press
  '70c3ded6-3416-47ca-b482-9c4a11dd6b4b': traits(['shoulders'], { doubleLoad: true }), // Incline Cable Fly
  'c25a94fd-0ded-4f4b-a005-8d5da9523508': traits(['triceps', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0.5 }), // Incline Push-up
  'eda3212c-fd6f-410e-a4e2-3acdb6b27018': traits(['triceps', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0.65 }), // Decline Push-up
  '42f6bb15-5aeb-427d-b731-56d900472284': traits(['triceps', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0.5 }), // Knee Push-up
  'f075584e-60df-4d35-87c1-b1bde2a120d0': traits(['triceps', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 1 }), // Chest Dips
  '04d804d8-5eaf-4c40-9f9b-9a35760109fb': traits(['biceps'], { loadType: 'assisted', bodyweightShare: 1 }), // Assisted Pull-up
  '67c42438-e151-4c4a-9543-e178bb1c436c': traits(['biceps'], { loadType: 'bodyweight', bodyweightShare: 1 }), // Neutral-Grip Pull-up
  '13601e67-9128-4c25-9d00-0bcc89cfd0ad': traits(['biceps'], { doubleLoad: true }), // Plate-Loaded Row
  '686827b4-9836-4f11-9d1b-c05a6b633abd': traits(['biceps'], { doubleLoad: true }), // Plate-Loaded Pulldown
  '702e2e80-349f-4903-a5b5-3a864416c34e': traits(['biceps']), // Underhand Barbell Row
  '221cd2f3-ab98-4b4d-84ee-0ba13417b189': traits(['biceps'], { doubleLoad: true }), // Bent-Over Dumbbell Row
  'd96fb762-ea75-48ec-bee6-b5af3b2aeada': traits(['biceps'], { doubleLoad: true }), // Chest-Supported Dumbbell Row
  '4000296b-bb0e-44ea-bac6-536ddfda3ad0': traits(['biceps'], { doubleLoad: true }), // One-Arm Cable Row
  'd7520621-1ed4-4e9d-9eeb-257945d23840': traits(['biceps'], { doubleLoad: true }), // One-Arm Lat Pulldown
  '5f59df28-09cf-4833-995c-4b280ab06df1': traits(['biceps'], { loadType: 'bodyweight', bodyweightShare: 0.65 }), // Inverted Row
  '013e8a2b-6859-45ca-93d2-ef9a5bb9ad5b': traits([]), // Back Extension Machine
  'aded6d91-12d3-45a7-8fa8-366087868f37': traits([]), // Pullover Machine
  'c1a0e6ca-0196-42ab-82ae-de740db83e4b': traits(['forearms']), // Barbell Shrug
  'e523552d-bc82-4009-8c1e-b38aef59e8eb': traits(['forearms'], { doubleLoad: true }), // Smith Machine Shrug
  '4a4f7c76-8786-4353-88a2-4d88f214971e': traits(['forearms'], { doubleLoad: true }), // Shrug Machine
  'b83905a2-46c7-46e4-8674-124a3d56fbc3': traits(['triceps'], { doubleLoad: true }), // Smith Machine Shoulder Press
  '14407730-a2c6-4382-a10a-3c9dd034c8c7': traits(['triceps'], { doubleLoad: true }), // Plate-Loaded Shoulder Press
  'b9990acc-c0eb-40e6-879e-3612002d5b75': traits(['triceps'], { doubleLoad: true }), // One-Arm Kettlebell Press
  'd6a0c714-899f-48ff-8c78-37fa9bd42a17': traits([]), // Cable Front Raises
  'b0966f88-d8ae-4451-ab8a-7fa92121d73a': traits([], { doubleLoad: true }), // Cable Reverse Fly
  'c0bf36b9-c91a-4ed0-9a40-83b2357de0f0': traits([], { doubleLoad: true }), // Cable External Rotation
  'fb371e5c-7faa-46ac-b696-5280fbcce61c': traits([], { doubleLoad: true }), // Dumbbell Curl
  '8ec94881-d682-4044-9d30-167da03b7320': traits([], { doubleLoad: true }), // Dumbbell Preacher Curl
  '9764aeeb-3887-4830-ba18-053460d60bd5': traits([], { doubleLoad: true }), // Spider Curl
  'ccf03043-a375-484f-b9f7-d40864b8716a': traits([], { doubleLoad: true }), // Bayesian Curl
  '1b00a5fc-402a-48ba-8b2f-451a9ca1014e': traits([], { doubleLoad: true }), // One-Arm Cable Curl
  'fbb831df-8bbd-4205-99b0-2ff7e12566f4': traits([], { doubleLoad: true }), // High Cable Curl
  'e23bb709-89d1-4883-8794-78e22281468d': traits([]), // Biceps Curl Machine
  '94243e96-3837-4886-92fe-a2a02bef1d95': traits([], { doubleLoad: true }), // One-Arm Cable Pushdown
  '120c2a4b-a080-4514-8cda-d5a43793d668': traits([]), // Reverse-Grip Pushdown
  '9158916a-8d7c-4440-bc04-b1045f11eff7': traits([], { doubleLoad: true }), // Dumbbell Skull Crusher
  '8ff12b8c-09dd-4817-9bc8-8d3af5f5e552': traits([], { doubleLoad: true }), // One-Arm Overhead Dumbbell Extension
  'e936805f-f1f0-4130-b313-e168a4b4542e': traits([]), // EZ-Bar Overhead Extension
  '48b1c040-3d01-436e-903d-572093182e84': traits([], { doubleLoad: true }), // Cable Triceps Kickback
  '6010efe7-1347-41bb-873a-d46c4c9cc428': traits(['chest', 'shoulders'], { loadType: 'assisted', bodyweightShare: 1 }), // Assisted Dips
  '9722d154-b869-4f78-8c2d-201d052eefeb': traits(['chest', 'shoulders'], { loadType: 'bodyweight', bodyweightShare: 0.65 }), // Diamond Push-up
  '71d60d65-91e3-4232-9f94-0b78b18f6f13': traits([]), // Triceps Extension Machine
  'df9b8c85-ea97-491a-94c1-61be95b19657': traits([], { doubleLoad: true }), // Dumbbell Wrist Curl
  '03743ea3-0f12-4647-b1b1-1e279fa9f93a': traits(['traps', 'core'], { measure: 'time', doubleLoad: true }), // Farmer's Walk
  '103f0808-0a17-4d88-8751-0b36ea042764': traits([], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Dead Hang
  '8801d107-ae88-4378-a2f7-621eea7be449': traits(['biceps']), // Reverse Cable Curl
  'f64fc55b-af41-45b1-b90e-f4a5100e948f': traits(['glutes', 'hamstrings', 'back', 'traps']), // Trap Bar Deadlift
  'd843df42-657f-4d17-bce0-b9a06a972459': traits(['glutes', 'adductors']), // Barbell Lunges
  '7ae1cf87-2088-423b-bc7d-5b16fe7d560e': traits(['glutes', 'adductors'], { doubleLoad: true }), // Walking Lunges
  '77969936-f7a1-4865-821f-95d54858ce13': traits(['glutes', 'adductors'], { doubleLoad: true }), // Smith Machine Split Squat
  '31239139-7847-45a7-951d-053ec52a402a': traits(['glutes'], { doubleLoad: true }), // Dumbbell Step-up
  '2e067eab-72fd-4898-b22c-4ab22acdd0b8': traits(['glutes', 'adductors']), // Belt Squat
  '29a0405f-8f38-46ee-acf9-0db3f949e83c': traits([], { doubleLoad: true }), // Single-Leg Extension
  '519c8e6a-3dfd-4820-aaec-f8a4ac748e9f': traits(['glutes', 'adductors'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Bodyweight Squat
  '767d7fa6-79f8-4f56-8892-6ea919f97db5': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Sissy Squat
  '00b38c3a-4792-460b-9543-1688e288b42a': traits(['glutes'], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Wall Sit
  'fd132c0a-28a0-4eb2-917e-7e3cfdccdce7': traits(['glutes', 'adductors']), // Dumbbell Sumo Squat
  '70e32273-eefd-4ff6-9364-c86b6dc038d4': traits(['glutes'], { doubleLoad: true }), // Single-Leg Romanian Deadlift
  '8e0220a1-279c-4a48-9eae-25feee459ecb': traits(['glutes'], { doubleLoad: true }), // Dumbbell Stiff-Leg Deadlift
  '41416200-26a5-46c6-889e-328422ee2596': traits([], { doubleLoad: true }), // Single-Leg Lying Leg Curl
  '8da3c9c6-e7b7-4e6f-92a9-f222e3290d68': traits(['glutes'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Swiss Ball Leg Curl
  '3a6ec9c7-d6c5-45c5-9efa-84070cbc1dfa': traits(['glutes'], { doubleLoad: true }), // Smith Machine Romanian Deadlift
  'b4177d0f-7da7-4aeb-aaf6-2ac1e2ff98e9': traits([], { doubleLoad: true }), // Cable Hip Adduction
  '5d0f7882-e66f-46fc-a378-5b247aa1ce4b': traits(['core'], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Copenhagen Plank
  'dd59117e-2634-4018-9b78-283219d08ed6': traits(['quads', 'glutes'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Lateral Lunge
  '743f964e-3a3c-4935-bbbd-c7b45523cff6': traits([], { doubleLoad: true }), // Cable Hip Abduction
  '669cdece-5421-4f99-a5c7-02006c0d2eef': traits(['hamstrings'], { doubleLoad: true }), // Smith Machine Hip Thrust
  '4f2518bb-ff74-45dc-b2a1-48e93869da8e': traits(['hamstrings'], { loadType: 'bodyweight', bodyweightShare: 0 }), // Single-Leg Hip Thrust
  'e8ef62ce-eaa9-46c6-90c5-0dc1cbefd646': traits(['hamstrings']), // Cable Pull-Through
  '2453de17-da28-4742-a44d-60848f330a34': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Donkey Kick
  '5d179e81-ec1a-4edd-9ade-456e9315fe34': traits(['quads', 'adductors'], { doubleLoad: true }), // Dumbbell Reverse Lunge
  'a9073b49-5085-47c7-afb8-d9c60b140513': traits([], { doubleLoad: true }), // Smith Machine Calf Raises
  '5f082a39-293d-45e5-bf2b-b0cca79b04f6': traits([]), // Donkey Calf Raises
  'acdbccf6-6f86-407d-9028-766c40e226ff': traits([], { loadType: 'bodyweight', bodyweightShare: 1 }), // Bodyweight Calf Raises
  'e1d67ce8-7bb7-45df-a911-449130697da7': traits([], { doubleLoad: true }), // Single-Leg Calf Raise Machine
  '3a51fc0f-58ac-494b-9fa4-cb064fdce131': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Tibialis Raises
  'f88e35e2-3812-405c-afda-64c8e48ed28a': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Tuck-up
  '3c476959-eeca-4ad0-98b8-42bc297b3de7': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // V-up
  'db855012-764f-4f25-899f-ef383ed390f4': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Oblique Crunch
  'a6623552-c9a3-48a8-abde-fe06e97ee58b': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Decline Sit-up
  '797f3144-bcf3-4097-9426-5b6dd5c1cfd2': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Sit-up
  '40cd4e6c-3675-40c7-8292-008b21be0ffd': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Captain's Chair Knee Raise
  '2330fd79-6fad-49e3-9852-effd793e900b': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Russian Twist
  '11b33142-caee-49aa-8906-79c37f43aa13': traits([], { doubleLoad: true }), // Cable Woodchopper
  'fb841363-5a1c-45d2-b124-afdc13b0af6d': traits([], { loadType: 'bodyweight', bodyweightShare: 0 }), // Dead Bug
  '0c986f86-c835-4f7f-93cd-aa6577e3d6e6': traits([], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Hollow Hold
  '78ab833f-a03e-425e-857b-0847d3781f07': traits(['shoulders'], { measure: 'time', loadType: 'bodyweight', bodyweightShare: 0 }), // Mountain Climber
  'f8e989e5-4f81-48a5-8f72-e9bc0a6564f4': traits([], { doubleLoad: true }), // Torso Rotation Machine
  '014f619b-94c6-4d48-81f4-aa1485fabc5c': traits([], { doubleLoad: true }), // Dumbbell Side Bend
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

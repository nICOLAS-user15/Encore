import type { EncoreDB } from './db'
import { nameKey } from '../lib/text'
import { LIBRARY_TRAITS } from './exerciseTraits'
import { updateRecord } from './repository'
import {
  LANGUAGES,
  type Equipment,
  type Exercise,
  type ExerciseTraits,
  type MuscleGroup,
  type Translated,
} from './types'

type SeedExercise = {
  id: string
  names: Translated
  muscleGroup: MuscleGroup
  equipment: Equipment
}

/*
 * Initial exercises, with the name in Portuguese and English.
 *
 * The IDs are FIXED on purpose (generated once and pasted here). If each
 * device drew a new UUID in the seed, the "Supino reto" on the phone and on the
 * computer would have different IDs and show up duplicated after syncing.
 * Exercises created by the user use `crypto.randomUUID()` as usual.
 *
 * The English names of the exercises follow the most common name (e.g. "Bench Press"):
 * exercises created by a ready-made program with that same name are recognized
 * as the same exercise.
 */
// One exercise per line, like a table (Prettier would break it into several lines):
// prettier-ignore
export const SEED_EXERCISES_V1: readonly SeedExercise[] = [
  // Chest
  { id: 'd583a392-b227-4970-a6ff-07c929916fd3', names: { pt: 'Supino reto com barra', en: 'Bench Press' }, muscleGroup: 'chest', equipment: 'barbell' },
  { id: 'a622af38-a710-488e-b39e-8c595b5b3a3e', names: { pt: 'Supino inclinado com halteres', en: 'Incline Dumbbell Bench Press' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: 'eccbc03e-9ee3-40f0-a9ae-545585464188', names: { pt: 'Crucifixo na máquina (peck deck)', en: 'Fly Machine' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '3476e4b6-7431-46ce-b50e-c654cd9fe413', names: { pt: 'Flexão de braço', en: 'Push-up' }, muscleGroup: 'chest', equipment: 'bodyweight' },
  // Back
  { id: '25040dfc-6e71-42e6-bf59-60592896dfa8', names: { pt: 'Levantamento terra', en: 'Deadlift' }, muscleGroup: 'back', equipment: 'barbell' },
  { id: '5288f16c-a4e3-4624-92c7-af4a86a9106e', names: { pt: 'Remada curvada com barra', en: 'Barbell Row' }, muscleGroup: 'back', equipment: 'barbell' },
  { id: '5cddea39-1d2a-4db6-8948-c7cbb9ce5b0f', names: { pt: 'Puxada frontal', en: 'Lat Pulldown' }, muscleGroup: 'back', equipment: 'cable' },
  { id: '5767b536-3667-4f49-87b6-c6e82876c3e8', names: { pt: 'Barra fixa', en: 'Pull-up' }, muscleGroup: 'back', equipment: 'bodyweight' },
  { id: '70ccae95-b924-473c-ba5d-f065a95bb0e6', names: { pt: 'Remada baixa', en: 'Seated Cable Row' }, muscleGroup: 'back', equipment: 'cable' },
  // Shoulders
  { id: 'b238da7f-84bd-4597-8ae5-ef944327ade3', names: { pt: 'Desenvolvimento militar', en: 'Overhead Press' }, muscleGroup: 'shoulders', equipment: 'barbell' },
  { id: '0a83f5f4-4394-41e2-9b53-70808a35693e', names: { pt: 'Elevação lateral', en: 'Lateral Raises (dumbbells)' }, muscleGroup: 'shoulders', equipment: 'dumbbell' },
  // Biceps
  { id: 'b49b53af-e001-4e85-a981-78184eb3ff35', names: { pt: 'Rosca direta com barra', en: 'Barbell Curl' }, muscleGroup: 'biceps', equipment: 'barbell' },
  { id: '3033c08e-bb9d-4b1b-8a62-f156a57d66c7', names: { pt: 'Rosca martelo', en: 'Hammer Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  // Triceps
  { id: '582071f6-194d-48c9-b94e-444f69374975', names: { pt: 'Tríceps na polia', en: 'Cable Triceps Pushdown' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '77b45908-566a-4f7f-b5ad-3fffc14d9856', names: { pt: 'Tríceps testa', en: 'Skull Crusher' }, muscleGroup: 'triceps', equipment: 'barbell' },
  { id: '521f85a1-bb9e-4e65-a62a-af68f1df421f', names: { pt: 'Mergulho nas paralelas', en: 'Dips' }, muscleGroup: 'triceps', equipment: 'bodyweight' },
  // Quadriceps
  { id: 'd83ca170-a96a-4895-b7ee-9f9957f035d2', names: { pt: 'Agachamento livre', en: 'Squats' }, muscleGroup: 'quads', equipment: 'barbell' },
  { id: '0f4b184d-9b1c-4a8a-8d0a-11bf5c0ac5b4', names: { pt: 'Leg press 45°', en: 'Leg Press 45°' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: 'e335814f-b2d5-4028-9af2-259a116840f9', names: { pt: 'Cadeira extensora', en: 'Leg Extensions' }, muscleGroup: 'quads', equipment: 'machine' },
  // Hamstrings
  { id: '9da25964-9985-4b1b-8a84-855fd55f1a08', names: { pt: 'Stiff', en: 'Stiff-Leg Deadlift' }, muscleGroup: 'hamstrings', equipment: 'barbell' },
  { id: '1b6f3b32-0bce-4d37-86ec-8fef101845c7', names: { pt: 'Mesa flexora', en: 'Leg Curl Machine' }, muscleGroup: 'hamstrings', equipment: 'machine' },
  // Glutes
  { id: '2edf3dbe-5a3c-40bb-9a80-5cf171da8c48', names: { pt: 'Elevação pélvica', en: 'Hip Thrust' }, muscleGroup: 'glutes', equipment: 'barbell' },
  // Calves
  { id: '76852518-5cd5-4585-9079-8e06cdc47e3c', names: { pt: 'Panturrilha em pé', en: 'Calf Raises (standing)' }, muscleGroup: 'calves', equipment: 'machine' },
  // Abs
  { id: 'b5f7016e-4be7-4632-b312-f5de2fb017fd', names: { pt: 'Prancha', en: 'Plank' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: 'ef4343bb-ffb2-4c16-b267-126b9534442e', names: { pt: 'Abdominal supra', en: 'Crunch' }, muscleGroup: 'core', equipment: 'bodyweight' },
]

/**
 * Extended library (200 exercises with the original ones). On devices already in use,
 * they are added by syncSeedExercises. syncSeedExercises skips names that already exist,
 * so an exercise created earlier with the same name does not show up duplicated.
 */
// prettier-ignore
export const SEED_EXERCISES_LIBRARY: readonly SeedExercise[] = [
  { id: 'aee18d73-1f6c-4568-90b7-e4917281659f', names: { pt: 'Supino inclinado com barra', en: 'Incline Bench Press' }, muscleGroup: 'chest', equipment: 'barbell' },
  { id: 'd72ef0e8-d942-4980-92ce-1b31d41f8c67', names: { pt: 'Supino declinado com barra', en: 'Decline Bench Press' }, muscleGroup: 'chest', equipment: 'barbell' },
  { id: '5f382664-7dd5-46b5-b88b-79e742fd06d1', names: { pt: 'Supino reto com halteres', en: 'Dumbbell Bench Press' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: 'a5a0e43c-ee0c-46c2-a5bd-1e83d66eeb3c', names: { pt: 'Supino na máquina', en: 'Chest Press Machine' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: 'f5480e76-c1da-4c45-96f6-23de628b278e', names: { pt: 'Supino inclinado na máquina', en: 'Incline Chest Press Machine' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '3a75b301-ff21-4bf5-ab7f-f16de42cd6c5', names: { pt: 'Supino no Smith', en: 'Smith Machine Bench Press' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '9c407137-217d-4869-8483-d748be7d461f', names: { pt: 'Crucifixo com halteres', en: 'Dumbbell Fly' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: '2d799026-23c1-4cc8-9bf1-b426b4770edd', names: { pt: 'Crucifixo inclinado com halteres', en: 'Incline Dumbbell Fly' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: 'dafbc67e-f391-4c59-8387-51aa987c4c9f', names: { pt: 'Crossover na polia', en: 'Cable Crossover' }, muscleGroup: 'chest', equipment: 'cable' },
  { id: 'f575fda0-9472-4d39-a0d3-6f02c89b10a6', names: { pt: 'Crossover de baixo para cima', en: 'Low-to-High Cable Fly' }, muscleGroup: 'chest', equipment: 'cable' },
  { id: '4adb3bf2-21b4-42e5-9b11-3dcb70e416fa', names: { pt: 'Pullover com halter', en: 'Dumbbell Pullover' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: '89f26fde-6ce5-40e7-96bc-d4e6afcf8efc', names: { pt: 'Puxada com triângulo', en: 'Triangle Lat Pulldown' }, muscleGroup: 'back', equipment: 'cable' },
  { id: '8fe5c73a-8791-431c-ac12-e5819988e3ee', names: { pt: 'Puxada supinada', en: 'Reverse-Grip Lat Pulldown' }, muscleGroup: 'back', equipment: 'cable' },
  { id: '12002bef-7553-4dba-a624-994b0a22786d', names: { pt: 'Pulldown com braços estendidos', en: 'Straight-Arm Pulldown' }, muscleGroup: 'back', equipment: 'cable' },
  { id: 'd77ae54e-616d-49b9-84d6-94c396d6262b', names: { pt: 'Remada cavalinho', en: 'T-Bar Row' }, muscleGroup: 'back', equipment: 'barbell' },
  { id: '27308cd4-6cf1-4e9d-affe-21c95e42641a', names: { pt: 'Remada unilateral com halter', en: 'One-Arm Dumbbell Row' }, muscleGroup: 'back', equipment: 'dumbbell' },
  { id: 'f766f061-4a7c-4ee9-be29-142a3c28c793', names: { pt: 'Remada na máquina', en: 'Machine Row' }, muscleGroup: 'back', equipment: 'machine' },
  { id: '81d1a72a-c0d7-44dc-91ec-42314377d551', names: { pt: 'Puxada na máquina', en: 'Machine Lat Pulldown' }, muscleGroup: 'back', equipment: 'machine' },
  { id: '635b5f61-d48d-46cc-b5ed-4e0435133558', names: { pt: 'Barra fixa supinada', en: 'Chin-up' }, muscleGroup: 'back', equipment: 'bodyweight' },
  { id: 'c90b3ea9-95d1-4c63-88e6-2e62c4fb1940', names: { pt: 'Hiperextensão lombar', en: 'Back Extensions' }, muscleGroup: 'back', equipment: 'bodyweight' },
  { id: '725dd439-48ff-4494-8fd3-70b2e78c5af2', names: { pt: 'Encolhimento com halteres', en: 'Dumbbell Shrug' }, muscleGroup: 'traps', equipment: 'dumbbell' },
  { id: 'dfc943fb-242e-4896-9e4c-8bc48cca7dd0', names: { pt: 'Desenvolvimento com halteres', en: 'Dumbbell Shoulder Press' }, muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { id: 'f2d4f167-0b44-4d10-9814-32ab5c199aed', names: { pt: 'Desenvolvimento na máquina', en: 'Shoulder Press Machine' }, muscleGroup: 'shoulders', equipment: 'machine' },
  { id: 'b3980f42-16cb-49c1-835e-f7ebabb55488', names: { pt: 'Desenvolvimento Arnold', en: 'Arnold Press' }, muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { id: 'a27f3818-b347-4fa1-9fbb-b0b8194f04ef', names: { pt: 'Elevação lateral na polia', en: 'Cable Lateral Raises' }, muscleGroup: 'shoulders', equipment: 'cable' },
  { id: 'c103b208-23b6-43d1-93aa-e70e9787d1cd', names: { pt: 'Elevação lateral na máquina', en: 'Lateral Raise Machine' }, muscleGroup: 'shoulders', equipment: 'machine' },
  { id: '8165e0f5-dfeb-43b6-b647-65f4c587762b', names: { pt: 'Elevação frontal', en: 'Front Raises' }, muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { id: 'b0f757ba-6181-4365-ac2d-6fd0d817a662', names: { pt: 'Crucifixo inverso na máquina', en: 'Reverse Fly Machine' }, muscleGroup: 'shoulders', equipment: 'machine' },
  { id: '1feed88c-1376-4147-9889-124e9477346a', names: { pt: 'Crucifixo inverso com halteres', en: 'Reverse Dumbbell Fly' }, muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { id: '2a7daf92-b906-46fc-994f-bfab5ac6e8cd', names: { pt: 'Face pull', en: 'Face Pull' }, muscleGroup: 'shoulders', equipment: 'cable' },
  { id: '19dead17-4106-459a-99ce-6cdc60e5ba32', names: { pt: 'Remada alta', en: 'Upright Row' }, muscleGroup: 'shoulders', equipment: 'barbell' },
  { id: '4e5d6b87-3734-42c8-b57a-53ef7ee898c2', names: { pt: 'Rosca alternada', en: 'Alternating Dumbbell Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: 'ff9eafae-33c9-41d2-ab2a-59b4cc3240f5', names: { pt: 'Rosca no banco 45°', en: 'Curls 45°' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: '52277721-e870-46ee-a609-9dc58f837228', names: { pt: 'Rosca direta com barra W', en: 'EZ-Bar Curl' }, muscleGroup: 'biceps', equipment: 'barbell' },
  { id: '29c3c19a-8497-4dcb-8a44-6e7a1ec3c119', names: { pt: 'Rosca Scott com barra W', en: 'EZ-Bar Preacher Curl' }, muscleGroup: 'biceps', equipment: 'barbell' },
  { id: '270e767f-2ba1-4c5c-bd91-114dac5ef29c', names: { pt: 'Rosca Scott na máquina', en: 'Scott Curl Machine' }, muscleGroup: 'biceps', equipment: 'machine' },
  { id: '2f8622c7-d00b-4c90-bfcd-36554202a19f', names: { pt: 'Rosca concentrada', en: 'Concentration Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: 'a1ed8737-0de8-4a00-ba7e-a55d20b5257b', names: { pt: 'Rosca na polia', en: 'Cable Curl' }, muscleGroup: 'biceps', equipment: 'cable' },
  { id: '93530056-c53b-4364-aa1e-13bf4679f726', names: { pt: 'Rosca martelo na corda', en: 'Rope Hammer Curl' }, muscleGroup: 'biceps', equipment: 'cable' },
  { id: '014ff5e5-ec9f-46cc-a993-c747476950dc', names: { pt: 'Tríceps corda', en: 'Rope Pushdown' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '7e4c27c6-a239-492b-ae6e-4a288e208d43', names: { pt: 'Tríceps francês na corda', en: 'French Triceps (rope)' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '2ebd4a81-0a89-4a2b-b585-99ebcc9881e5', names: { pt: 'Tríceps francês com halter', en: 'Overhead Dumbbell Extension' }, muscleGroup: 'triceps', equipment: 'dumbbell' },
  { id: '9df22a6d-2721-4ffd-aa9e-d8bbb2d57017', names: { pt: 'Tríceps coice', en: 'Triceps Kickback' }, muscleGroup: 'triceps', equipment: 'dumbbell' },
  { id: 'cab21a0e-1632-4cf3-b801-a15227f3ac33', names: { pt: 'Supino fechado', en: 'Close-Grip Bench Press' }, muscleGroup: 'triceps', equipment: 'barbell' },
  { id: 'a46b768a-2207-418c-b3d1-0ec86aad9cd3', names: { pt: 'Tríceps na máquina', en: 'Triceps Dip Machine' }, muscleGroup: 'triceps', equipment: 'machine' },
  { id: 'fa81a354-7c41-4b4a-853d-9579b8709148', names: { pt: 'Mergulho no banco', en: 'Bench Dips' }, muscleGroup: 'triceps', equipment: 'bodyweight' },
  { id: '02d86c23-9f8e-40e2-901b-78991af0f2a6', names: { pt: 'Agachamento pêndulo / hack', en: 'Pendulum / Hack Squat' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: 'efd93151-8fcb-47d5-aa56-413587294bb8', names: { pt: 'Leg press unilateral', en: 'Unilateral Leg Press' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: 'b1899f84-e157-4764-94eb-1e3ca9bec531', names: { pt: 'Leg press horizontal', en: 'Horizontal Leg Press' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: '98c249d7-bd7a-4fba-bf54-672854eb0003', names: { pt: 'Agachamento no Smith', en: 'Smith Machine Squat' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: '6c66257c-52dc-439c-bbe3-5f4b476e87b2', names: { pt: 'Agachamento frontal', en: 'Front Squat' }, muscleGroup: 'quads', equipment: 'barbell' },
  { id: 'e2693e30-d085-4e83-b108-248ea6b4bbe7', names: { pt: 'Agachamento búlgaro', en: 'Bulgarian Split Squat' }, muscleGroup: 'quads', equipment: 'dumbbell' },
  { id: 'e03ea205-bedb-4b85-8659-19f81c528fd6', names: { pt: 'Afundo com halteres', en: 'Dumbbell Lunges' }, muscleGroup: 'quads', equipment: 'dumbbell' },
  { id: 'eb658e68-5211-4b37-9ca9-375fb1e04c45', names: { pt: 'Agachamento goblet', en: 'Goblet Squat' }, muscleGroup: 'quads', equipment: 'kettlebell' },
  { id: 'd23b61e8-70b3-44c7-a268-e471a0950897', names: { pt: 'Cadeira adutora', en: 'Hip Adduction Machine' }, muscleGroup: 'adductors', equipment: 'machine' },
  { id: 'c908bf0c-8e2e-49f1-a9db-3601e9407f81', names: { pt: 'Levantamento terra romeno', en: 'Romanian Deadlift' }, muscleGroup: 'hamstrings', equipment: 'barbell' },
  { id: '4060d00f-c826-4fd1-bfca-7220f4fef219', names: { pt: 'Terra romeno com halteres', en: 'RDL (dumbbells)' }, muscleGroup: 'hamstrings', equipment: 'dumbbell' },
  { id: 'e2d12654-e5db-4aea-b3d1-d005e806d4b4', names: { pt: 'Cadeira flexora', en: 'Seated Leg Curl' }, muscleGroup: 'hamstrings', equipment: 'machine' },
  { id: '7fd466e8-3a82-4b26-aa67-9c89157604d7', names: { pt: 'Flexora em pé', en: 'Standing Leg Curl' }, muscleGroup: 'hamstrings', equipment: 'machine' },
  { id: 'ebfea39b-0245-4898-8903-9b6d6008dd1c', names: { pt: 'Bom dia (good morning)', en: 'Good Morning' }, muscleGroup: 'hamstrings', equipment: 'barbell' },
  { id: '768b3d09-32a1-4cde-9b1d-4811f51bcf35', names: { pt: 'Flexão nórdica', en: 'Nordic Curl' }, muscleGroup: 'hamstrings', equipment: 'bodyweight' },
  { id: '03294142-44ff-4d08-bda2-47607bd5262a', names: { pt: 'Elevação pélvica na máquina', en: 'Hip Thrust Machine' }, muscleGroup: 'glutes', equipment: 'machine' },
  { id: '73aec486-d10b-489b-9499-dfb3acfbd82a', names: { pt: 'Ponte de glúteo', en: 'Glute Bridge' }, muscleGroup: 'glutes', equipment: 'bodyweight' },
  { id: 'e1d4fcd9-221f-4408-8ad5-af331b6f5ce0', names: { pt: 'Cadeira abdutora', en: 'Hip Abduction Machine' }, muscleGroup: 'glutes', equipment: 'machine' },
  { id: '8fbad080-96c0-4c36-b567-126ed13af8db', names: { pt: 'Glúteo na polia (coice)', en: 'Cable Glute Kickback' }, muscleGroup: 'glutes', equipment: 'cable' },
  { id: 'c8bf1a16-14a9-4eb0-9ccd-39187e9218e2', names: { pt: 'Glúteo na máquina (coice)', en: 'Glute Kickback Machine' }, muscleGroup: 'glutes', equipment: 'machine' },
  { id: 'b250954f-c344-460b-8310-15fce5880f23', names: { pt: 'Levantamento terra sumô', en: 'Sumo Deadlift' }, muscleGroup: 'glutes', equipment: 'barbell' },
  { id: 'b8de86a3-f04a-40ac-b713-dd7d673974db', names: { pt: 'Swing com kettlebell', en: 'Kettlebell Swing' }, muscleGroup: 'glutes', equipment: 'kettlebell' },
  { id: '497b0419-7734-497e-a5ee-ea80a66063f3', names: { pt: 'Panturrilha sentado', en: 'Calf Raises (seated)' }, muscleGroup: 'calves', equipment: 'machine' },
  { id: '8d7de7f6-c6de-48ac-8579-0d46ef7db24a', names: { pt: 'Panturrilha no leg press', en: 'Leg Press Calf Raises' }, muscleGroup: 'calves', equipment: 'machine' },
  { id: '4fb9f853-28d2-4d35-bb98-b329d071aa1f', names: { pt: 'Panturrilha unilateral com halter', en: 'Single-Leg Calf Raise' }, muscleGroup: 'calves', equipment: 'dumbbell' },
  { id: '11446671-d54a-409f-8054-b4b55b23d0af', names: { pt: 'Abdominal na máquina', en: 'Abs Machine' }, muscleGroup: 'core', equipment: 'machine' },
  { id: '98055ef9-4e27-46bd-b57d-ce0874d27b2f', names: { pt: 'Abdominal na polia', en: 'Cable Crunch' }, muscleGroup: 'core', equipment: 'cable' },
  { id: 'd6f87811-869d-4d76-8762-fd0556ee5bc6', names: { pt: 'Elevação de pernas na barra', en: 'Hanging Leg Raise' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '535b9c3b-9d2d-4f22-8e3c-824535634026', names: { pt: 'Abdominal infra no banco', en: 'Lying Leg Raise' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: 'cf54a3fd-bd6a-4f48-a9dc-68e55c30a3e8', names: { pt: 'Abdominal bicicleta', en: 'Bicycle Crunch' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '649466c2-d9e3-4843-90c2-5733d3b75b08', names: { pt: 'Prancha lateral', en: 'Side Plank' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '9df71f4e-6b3c-4533-aa56-52572e50c742', names: { pt: 'Roda abdominal', en: 'Ab Wheel Rollout' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '98165759-8661-4be9-b306-730762adbce6', names: { pt: 'Pallof press', en: 'Pallof Press' }, muscleGroup: 'core', equipment: 'cable' },
  { id: '1000d692-94d1-442d-82e0-866635900983', names: { pt: 'Rosca de punho com barra', en: 'Barbell Wrist Curl' }, muscleGroup: 'forearms', equipment: 'barbell' },
  { id: '3300825f-f810-4f51-b6d4-d5279ae420b6', names: { pt: 'Rosca de punho inversa com barra', en: 'Reverse Barbell Wrist Curl' }, muscleGroup: 'forearms', equipment: 'barbell' },
  { id: '6307ee40-d08f-4567-bfc3-ddda628f0c85', names: { pt: 'Rosca inversa com barra', en: 'Reverse Barbell Curl' }, muscleGroup: 'forearms', equipment: 'barbell' },
  // Added in 1.3.0
  { id: '80eac60a-17ca-49c5-855c-8160fc2e44bf', names: { pt: 'Supino inclinado no Smith', en: 'Incline Smith Machine Press' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '01711690-31f7-4270-bd62-ef6290832b4a', names: { pt: 'Supino declinado com halteres', en: 'Decline Dumbbell Bench Press' }, muscleGroup: 'chest', equipment: 'dumbbell' },
  { id: '2d738ada-8e36-4e90-a2ef-b13746132ef6', names: { pt: 'Supino articulado', en: 'Plate-Loaded Chest Press' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '3da5be21-f826-4363-944a-cee6045297af', names: { pt: 'Supino inclinado articulado', en: 'Plate-Loaded Incline Press' }, muscleGroup: 'chest', equipment: 'machine' },
  { id: '70c3ded6-3416-47ca-b482-9c4a11dd6b4b', names: { pt: 'Crucifixo inclinado na polia', en: 'Incline Cable Fly' }, muscleGroup: 'chest', equipment: 'cable' },
  { id: 'c25a94fd-0ded-4f4b-a005-8d5da9523508', names: { pt: 'Flexão inclinada (mãos no banco)', en: 'Incline Push-up' }, muscleGroup: 'chest', equipment: 'bodyweight' },
  { id: 'eda3212c-fd6f-410e-a4e2-3acdb6b27018', names: { pt: 'Flexão declinada (pés no banco)', en: 'Decline Push-up' }, muscleGroup: 'chest', equipment: 'bodyweight' },
  { id: '42f6bb15-5aeb-427d-b731-56d900472284', names: { pt: 'Flexão com joelhos apoiados', en: 'Knee Push-up' }, muscleGroup: 'chest', equipment: 'bodyweight' },
  { id: 'f075584e-60df-4d35-87c1-b1bde2a120d0', names: { pt: 'Paralelas com foco no peito', en: 'Chest Dips' }, muscleGroup: 'chest', equipment: 'bodyweight' },
  { id: '04d804d8-5eaf-4c40-9f9b-9a35760109fb', names: { pt: 'Barra fixa assistida (graviton)', en: 'Assisted Pull-up' }, muscleGroup: 'back', equipment: 'machine' },
  { id: '67c42438-e151-4c4a-9543-e178bb1c436c', names: { pt: 'Barra fixa com pegada neutra', en: 'Neutral-Grip Pull-up' }, muscleGroup: 'back', equipment: 'bodyweight' },
  { id: '13601e67-9128-4c25-9d00-0bcc89cfd0ad', names: { pt: 'Remada articulada', en: 'Plate-Loaded Row' }, muscleGroup: 'back', equipment: 'machine' },
  { id: '686827b4-9836-4f11-9d1b-c05a6b633abd', names: { pt: 'Puxada articulada', en: 'Plate-Loaded Pulldown' }, muscleGroup: 'back', equipment: 'machine' },
  { id: '702e2e80-349f-4903-a5b5-3a864416c34e', names: { pt: 'Remada curvada supinada', en: 'Underhand Barbell Row' }, muscleGroup: 'back', equipment: 'barbell' },
  { id: '221cd2f3-ab98-4b4d-84ee-0ba13417b189', names: { pt: 'Remada curvada com halteres', en: 'Bent-Over Dumbbell Row' }, muscleGroup: 'back', equipment: 'dumbbell' },
  { id: 'd96fb762-ea75-48ec-bee6-b5af3b2aeada', names: { pt: 'Remada no banco inclinado com halteres', en: 'Chest-Supported Dumbbell Row' }, muscleGroup: 'back', equipment: 'dumbbell' },
  { id: '4000296b-bb0e-44ea-bac6-536ddfda3ad0', names: { pt: 'Remada unilateral na polia', en: 'One-Arm Cable Row' }, muscleGroup: 'back', equipment: 'cable' },
  { id: 'd7520621-1ed4-4e9d-9eeb-257945d23840', names: { pt: 'Puxada unilateral na polia', en: 'One-Arm Lat Pulldown' }, muscleGroup: 'back', equipment: 'cable' },
  { id: '5f59df28-09cf-4833-995c-4b280ab06df1', names: { pt: 'Remada invertida', en: 'Inverted Row' }, muscleGroup: 'back', equipment: 'bodyweight' },
  { id: '013e8a2b-6859-45ca-93d2-ef9a5bb9ad5b', names: { pt: 'Cadeira lombar', en: 'Back Extension Machine' }, muscleGroup: 'back', equipment: 'machine' },
  { id: 'aded6d91-12d3-45a7-8fa8-366087868f37', names: { pt: 'Pullover na máquina', en: 'Pullover Machine' }, muscleGroup: 'back', equipment: 'machine' },
  { id: 'c1a0e6ca-0196-42ab-82ae-de740db83e4b', names: { pt: 'Encolhimento com barra', en: 'Barbell Shrug' }, muscleGroup: 'traps', equipment: 'barbell' },
  { id: 'e523552d-bc82-4009-8c1e-b38aef59e8eb', names: { pt: 'Encolhimento no Smith', en: 'Smith Machine Shrug' }, muscleGroup: 'traps', equipment: 'machine' },
  { id: '4a4f7c76-8786-4353-88a2-4d88f214971e', names: { pt: 'Encolhimento na máquina', en: 'Shrug Machine' }, muscleGroup: 'traps', equipment: 'machine' },
  { id: 'b83905a2-46c7-46e4-8674-124a3d56fbc3', names: { pt: 'Desenvolvimento no Smith', en: 'Smith Machine Shoulder Press' }, muscleGroup: 'shoulders', equipment: 'machine' },
  { id: '14407730-a2c6-4382-a10a-3c9dd034c8c7', names: { pt: 'Desenvolvimento articulado', en: 'Plate-Loaded Shoulder Press' }, muscleGroup: 'shoulders', equipment: 'machine' },
  { id: 'b9990acc-c0eb-40e6-879e-3612002d5b75', names: { pt: 'Desenvolvimento unilateral com kettlebell', en: 'One-Arm Kettlebell Press' }, muscleGroup: 'shoulders', equipment: 'kettlebell' },
  { id: 'd6a0c714-899f-48ff-8c78-37fa9bd42a17', names: { pt: 'Elevação frontal na polia', en: 'Cable Front Raises' }, muscleGroup: 'shoulders', equipment: 'cable' },
  { id: 'b0966f88-d8ae-4451-ab8a-7fa92121d73a', names: { pt: 'Crucifixo inverso na polia', en: 'Cable Reverse Fly' }, muscleGroup: 'shoulders', equipment: 'cable' },
  { id: 'c0bf36b9-c91a-4ed0-9a40-83b2357de0f0', names: { pt: 'Rotação externa na polia', en: 'Cable External Rotation' }, muscleGroup: 'shoulders', equipment: 'cable' },
  { id: 'fb371e5c-7faa-46ac-b696-5280fbcce61c', names: { pt: 'Rosca simultânea com halteres', en: 'Dumbbell Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: '8ec94881-d682-4044-9d30-167da03b7320', names: { pt: 'Rosca Scott com halter', en: 'Dumbbell Preacher Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: '9764aeeb-3887-4830-ba18-053460d60bd5', names: { pt: 'Rosca spider', en: 'Spider Curl' }, muscleGroup: 'biceps', equipment: 'dumbbell' },
  { id: 'ccf03043-a375-484f-b9f7-d40864b8716a', names: { pt: 'Rosca bayesiana', en: 'Bayesian Curl' }, muscleGroup: 'biceps', equipment: 'cable' },
  { id: '1b00a5fc-402a-48ba-8b2f-451a9ca1014e', names: { pt: 'Rosca unilateral na polia', en: 'One-Arm Cable Curl' }, muscleGroup: 'biceps', equipment: 'cable' },
  { id: 'fbb831df-8bbd-4205-99b0-2ff7e12566f4', names: { pt: 'Rosca na polia alta', en: 'High Cable Curl' }, muscleGroup: 'biceps', equipment: 'cable' },
  { id: 'e23bb709-89d1-4883-8794-78e22281468d', names: { pt: 'Rosca direta na máquina', en: 'Biceps Curl Machine' }, muscleGroup: 'biceps', equipment: 'machine' },
  { id: '94243e96-3837-4886-92fe-a2a02bef1d95', names: { pt: 'Tríceps unilateral na polia', en: 'One-Arm Cable Pushdown' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '120c2a4b-a080-4514-8cda-d5a43793d668', names: { pt: 'Tríceps inverso na polia', en: 'Reverse-Grip Pushdown' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '9158916a-8d7c-4440-bc04-b1045f11eff7', names: { pt: 'Tríceps testa com halteres', en: 'Dumbbell Skull Crusher' }, muscleGroup: 'triceps', equipment: 'dumbbell' },
  { id: '8ff12b8c-09dd-4817-9bc8-8d3af5f5e552', names: { pt: 'Tríceps francês unilateral', en: 'One-Arm Overhead Dumbbell Extension' }, muscleGroup: 'triceps', equipment: 'dumbbell' },
  { id: 'e936805f-f1f0-4130-b313-e168a4b4542e', names: { pt: 'Tríceps francês com barra W', en: 'EZ-Bar Overhead Extension' }, muscleGroup: 'triceps', equipment: 'barbell' },
  { id: '48b1c040-3d01-436e-903d-572093182e84', names: { pt: 'Tríceps coice na polia', en: 'Cable Triceps Kickback' }, muscleGroup: 'triceps', equipment: 'cable' },
  { id: '6010efe7-1347-41bb-873a-d46c4c9cc428', names: { pt: 'Paralelas assistidas (graviton)', en: 'Assisted Dips' }, muscleGroup: 'triceps', equipment: 'machine' },
  { id: '9722d154-b869-4f78-8c2d-201d052eefeb', names: { pt: 'Flexão diamante', en: 'Diamond Push-up' }, muscleGroup: 'triceps', equipment: 'bodyweight' },
  { id: '71d60d65-91e3-4232-9f94-0b78b18f6f13', names: { pt: 'Extensão de tríceps na máquina', en: 'Triceps Extension Machine' }, muscleGroup: 'triceps', equipment: 'machine' },
  { id: 'df9b8c85-ea97-491a-94c1-61be95b19657', names: { pt: 'Rosca de punho com halteres', en: 'Dumbbell Wrist Curl' }, muscleGroup: 'forearms', equipment: 'dumbbell' },
  { id: '03743ea3-0f12-4647-b1b1-1e279fa9f93a', names: { pt: 'Caminhada do fazendeiro', en: "Farmer's Walk" }, muscleGroup: 'forearms', equipment: 'dumbbell' },
  { id: '103f0808-0a17-4d88-8751-0b36ea042764', names: { pt: 'Suspensão na barra', en: 'Dead Hang' }, muscleGroup: 'forearms', equipment: 'bodyweight' },
  { id: '8801d107-ae88-4378-a2f7-621eea7be449', names: { pt: 'Rosca inversa na polia', en: 'Reverse Cable Curl' }, muscleGroup: 'forearms', equipment: 'cable' },
  { id: 'f64fc55b-af41-45b1-b90e-f4a5100e948f', names: { pt: 'Levantamento terra com barra hexagonal', en: 'Trap Bar Deadlift' }, muscleGroup: 'quads', equipment: 'barbell' },
  { id: 'd843df42-657f-4d17-bce0-b9a06a972459', names: { pt: 'Afundo com barra', en: 'Barbell Lunges' }, muscleGroup: 'quads', equipment: 'barbell' },
  { id: '7ae1cf87-2088-423b-bc7d-5b16fe7d560e', names: { pt: 'Passada com halteres', en: 'Walking Lunges' }, muscleGroup: 'quads', equipment: 'dumbbell' },
  { id: '77969936-f7a1-4865-821f-95d54858ce13', names: { pt: 'Afundo no Smith', en: 'Smith Machine Split Squat' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: '31239139-7847-45a7-951d-053ec52a402a', names: { pt: 'Subida no banco com halteres', en: 'Dumbbell Step-up' }, muscleGroup: 'quads', equipment: 'dumbbell' },
  { id: '2e067eab-72fd-4898-b22c-4ab22acdd0b8', names: { pt: 'Agachamento com cinto', en: 'Belt Squat' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: '29a0405f-8f38-46ee-acf9-0db3f949e83c', names: { pt: 'Cadeira extensora unilateral', en: 'Single-Leg Extension' }, muscleGroup: 'quads', equipment: 'machine' },
  { id: '519c8e6a-3dfd-4820-aaec-f8a4ac748e9f', names: { pt: 'Agachamento com peso corporal', en: 'Bodyweight Squat' }, muscleGroup: 'quads', equipment: 'bodyweight' },
  { id: '767d7fa6-79f8-4f56-8892-6ea919f97db5', names: { pt: 'Agachamento sissy', en: 'Sissy Squat' }, muscleGroup: 'quads', equipment: 'bodyweight' },
  { id: '00b38c3a-4792-460b-9543-1688e288b42a', names: { pt: 'Cadeirinha na parede', en: 'Wall Sit' }, muscleGroup: 'quads', equipment: 'bodyweight' },
  { id: 'fd132c0a-28a0-4eb2-917e-7e3cfdccdce7', names: { pt: 'Agachamento sumô com halter', en: 'Dumbbell Sumo Squat' }, muscleGroup: 'quads', equipment: 'dumbbell' },
  { id: '70e32273-eefd-4ff6-9364-c86b6dc038d4', names: { pt: 'Terra romeno unilateral', en: 'Single-Leg Romanian Deadlift' }, muscleGroup: 'hamstrings', equipment: 'dumbbell' },
  { id: '8e0220a1-279c-4a48-9eae-25feee459ecb', names: { pt: 'Stiff com halteres', en: 'Dumbbell Stiff-Leg Deadlift' }, muscleGroup: 'hamstrings', equipment: 'dumbbell' },
  { id: '41416200-26a5-46c6-889e-328422ee2596', names: { pt: 'Mesa flexora unilateral', en: 'Single-Leg Lying Leg Curl' }, muscleGroup: 'hamstrings', equipment: 'machine' },
  { id: '8da3c9c6-e7b7-4e6f-92a9-f222e3290d68', names: { pt: 'Flexora na bola', en: 'Swiss Ball Leg Curl' }, muscleGroup: 'hamstrings', equipment: 'bodyweight' },
  { id: '3a6ec9c7-d6c5-45c5-9efa-84070cbc1dfa', names: { pt: 'Terra romeno no Smith', en: 'Smith Machine Romanian Deadlift' }, muscleGroup: 'hamstrings', equipment: 'machine' },
  { id: 'b4177d0f-7da7-4aeb-aaf6-2ac1e2ff98e9', names: { pt: 'Adução na polia', en: 'Cable Hip Adduction' }, muscleGroup: 'adductors', equipment: 'cable' },
  { id: '5d0f7882-e66f-46fc-a378-5b247aa1ce4b', names: { pt: 'Prancha Copenhague', en: 'Copenhagen Plank' }, muscleGroup: 'adductors', equipment: 'bodyweight' },
  { id: 'dd59117e-2634-4018-9b78-283219d08ed6', names: { pt: 'Afundo lateral', en: 'Lateral Lunge' }, muscleGroup: 'adductors', equipment: 'bodyweight' },
  { id: '743f964e-3a3c-4935-bbbd-c7b45523cff6', names: { pt: 'Abdução na polia', en: 'Cable Hip Abduction' }, muscleGroup: 'glutes', equipment: 'cable' },
  { id: '669cdece-5421-4f99-a5c7-02006c0d2eef', names: { pt: 'Elevação pélvica no Smith', en: 'Smith Machine Hip Thrust' }, muscleGroup: 'glutes', equipment: 'machine' },
  { id: '4f2518bb-ff74-45dc-b2a1-48e93869da8e', names: { pt: 'Elevação pélvica unilateral', en: 'Single-Leg Hip Thrust' }, muscleGroup: 'glutes', equipment: 'bodyweight' },
  { id: 'e8ef62ce-eaa9-46c6-90c5-0dc1cbefd646', names: { pt: 'Puxada entre as pernas na polia', en: 'Cable Pull-Through' }, muscleGroup: 'glutes', equipment: 'cable' },
  { id: '2453de17-da28-4742-a44d-60848f330a34', names: { pt: 'Glúteo quatro apoios', en: 'Donkey Kick' }, muscleGroup: 'glutes', equipment: 'bodyweight' },
  { id: '5d179e81-ec1a-4edd-9ade-456e9315fe34', names: { pt: 'Recuo com halteres', en: 'Dumbbell Reverse Lunge' }, muscleGroup: 'glutes', equipment: 'dumbbell' },
  { id: 'a9073b49-5085-47c7-afb8-d9c60b140513', names: { pt: 'Panturrilha em pé no Smith', en: 'Smith Machine Calf Raises' }, muscleGroup: 'calves', equipment: 'machine' },
  { id: '5f082a39-293d-45e5-bf2b-b0cca79b04f6', names: { pt: 'Panturrilha burrinho', en: 'Donkey Calf Raises' }, muscleGroup: 'calves', equipment: 'machine' },
  { id: 'acdbccf6-6f86-407d-9028-766c40e226ff', names: { pt: 'Panturrilha em pé com peso corporal', en: 'Bodyweight Calf Raises' }, muscleGroup: 'calves', equipment: 'bodyweight' },
  { id: 'e1d67ce8-7bb7-45df-a911-449130697da7', names: { pt: 'Panturrilha unilateral na máquina', en: 'Single-Leg Calf Raise Machine' }, muscleGroup: 'calves', equipment: 'machine' },
  { id: '3a51fc0f-58ac-494b-9fa4-cb064fdce131', names: { pt: 'Elevação de ponta dos pés (tibial)', en: 'Tibialis Raises' }, muscleGroup: 'calves', equipment: 'bodyweight' },
  { id: 'f88e35e2-3812-405c-afda-64c8e48ed28a', names: { pt: 'Abdominal remador', en: 'Tuck-up' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '3c476959-eeca-4ad0-98b8-42bc297b3de7', names: { pt: 'Abdominal canivete', en: 'V-up' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: 'db855012-764f-4f25-899f-ef383ed390f4', names: { pt: 'Abdominal oblíquo', en: 'Oblique Crunch' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: 'a6623552-c9a3-48a8-abde-fe06e97ee58b', names: { pt: 'Abdominal no banco declinado', en: 'Decline Sit-up' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '797f3144-bcf3-4097-9426-5b6dd5c1cfd2', names: { pt: 'Abdominal completo', en: 'Sit-up' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '40cd4e6c-3675-40c7-8292-008b21be0ffd', names: { pt: 'Elevação de joelhos na paralela', en: "Captain's Chair Knee Raise" }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '2330fd79-6fad-49e3-9852-effd793e900b', names: { pt: 'Rotação russa', en: 'Russian Twist' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '11b33142-caee-49aa-8906-79c37f43aa13', names: { pt: 'Lenhador na polia', en: 'Cable Woodchopper' }, muscleGroup: 'core', equipment: 'cable' },
  { id: 'fb841363-5a1c-45d2-b124-afdc13b0af6d', names: { pt: 'Inseto morto (dead bug)', en: 'Dead Bug' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '0c986f86-c835-4f7f-93cd-aa6577e3d6e6', names: { pt: 'Canoa isométrica', en: 'Hollow Hold' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: '78ab833f-a03e-425e-857b-0847d3781f07', names: { pt: 'Escalador', en: 'Mountain Climber' }, muscleGroup: 'core', equipment: 'bodyweight' },
  { id: 'f8e989e5-4f81-48a5-8f72-e9bc0a6564f4', names: { pt: 'Rotação de tronco na máquina', en: 'Torso Rotation Machine' }, muscleGroup: 'core', equipment: 'machine' },
  { id: '014f619b-94c6-4d48-81f4-aa1485fabc5c', names: { pt: 'Flexão lateral com halter', en: 'Dumbbell Side Bend' }, muscleGroup: 'core', equipment: 'dumbbell' },
]

/** An exercise of the library as it goes to the database. */
export type LibraryExercise = SeedExercise & { traits: ExerciseTraits }

/**
 * All initial exercises: the original list + the extended library, with their traits
 * (kept apart in exerciseTraits.ts, because the original list is frozen).
 */
export const SEED_EXERCISES: readonly LibraryExercise[] = [
  ...SEED_EXERCISES_V1,
  ...SEED_EXERCISES_LIBRARY,
].map((seed) => ({ ...seed, traits: LIBRARY_TRAITS[seed.id] }))

/**
 * Adds to the database the seed exercises that are still missing. Runs every time the app opens.
 *
 * Before, the seed only ran on an empty database, so new exercises
 * added here would never reach people already using the app. Now each exercise
 * is added if it does not exist yet, with three safeguards:
 * - compares the id against ALL records, including deleted ones: what the
 *   user deleted does not "resurrect";
 * - is not added if an exercise with the same name already exists (in any language),
 *   such as those created by the user: so nothing shows up duplicated;
 * - runs in a write transaction: two simultaneous calls (e.g. React
 *   StrictMode) cannot insert twice.
 *
 * Then `refreshExerciseTraits` brings the exercises already here up to date.
 *
 * Returns how many exercises were inserted.
 */
export async function syncSeedExercises(db: EncoreDB): Promise<number> {
  return db.transaction('rw', db.exercises, async () => {
    await refreshExerciseTraits(db)
    const existing = await db.exercises.toArray()
    const ids = new Set(existing.map((exercise) => exercise.id))
    const names = new Set(
      existing.flatMap((exercise) =>
        LANGUAGES.map((lang) => nameKey(exercise.names[lang])),
      ),
    )

    const missing = SEED_EXERCISES.filter(
      (seed) =>
        !ids.has(seed.id) &&
        !LANGUAGES.some((lang) => names.has(nameKey(seed.names[lang]))),
    )
    if (missing.length === 0) {
      return 0
    }

    const now = Date.now()
    const exercises: Exercise[] = missing.map((seed) => ({
      ...seed,
      isCustom: false,
      createdAt: now,
      // 0: the seed exercise never "wins" over a version coming from a backup (for example,
      // a deletion) when merging data; any user edit is newer.
      updatedAt: 0,
      deletedAt: null,
    }))
    await db.exercises.bulkAdd(exercises)
    return exercises.length
  })
}

/**
 * Gives the exercises already in the database what the code knows about them. Runs at every
 * launch and after a backup import (an old file brings exercises without traits):
 * - a library exercise follows the code (muscle group, equipment, traits). Nobody can edit
 *   it, so nothing is lost; like the rest of the seed it keeps `updatedAt` and is never
 *   marked `unsynced` (the exception to "writes only through repository.ts");
 * - an exercise that was never classified and has the NAME of a library one (created before
 *   the library had it, or by the old sample program) inherits its muscle group and traits.
 *   One already classified is the user's choice and is left alone.
 *
 * Returns how many exercises changed.
 */
export async function refreshExerciseTraits(db: EncoreDB): Promise<number> {
  return db.transaction('rw', db.exercises, async () => {
    let changed = 0
    for (const exercise of await db.exercises.toArray()) {
      const library = exercise.isCustom ? undefined : libraryById.get(exercise.id)
      if (library) {
        const { muscleGroup, equipment, traits } = library
        const current = [exercise.muscleGroup, exercise.equipment, exercise.traits]
        if (
          JSON.stringify(current) !== JSON.stringify([muscleGroup, equipment, traits])
        ) {
          await db.exercises.put({ ...exercise, muscleGroup, equipment, traits })
          changed++
        }
        continue
      }
      if (exercise.traits) {
        continue
      }
      const twin = libraryExerciseOf(exercise)
      if (twin) {
        await updateRecord(db.exercises, exercise.id, {
          muscleGroup: twin.muscleGroup,
          traits: twin.traits,
        })
        changed++
      }
    }
    return changed
  })
}

/**
 * The library exercise this one is: itself, or the one with the same name (in any language)
 * when it was created by the user or by the old sample program.
 */
export function libraryExerciseOf(
  exercise: Pick<Exercise, 'id' | 'names'>,
): LibraryExercise | undefined {
  return (
    libraryById.get(exercise.id) ??
    LANGUAGES.map((lang) => libraryByName.get(nameKey(exercise.names[lang]))).find(
      (match) => match !== undefined,
    )
  )
}

const libraryById = new Map(SEED_EXERCISES.map((seed) => [seed.id, seed]))
const libraryByName = new Map(
  SEED_EXERCISES.flatMap((seed) =>
    LANGUAGES.map((lang) => [nameKey(seed.names[lang]), seed] as const),
  ),
)

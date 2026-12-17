import type { MuscleGroup } from '../db/types'

/** How lit each muscle is, from 0 (off) to 1 (fully lit). Absent = off. */
export type MuscleLevels = Partial<Record<MuscleGroup, number>>

/** A muscle that only helps is lit this much (the main one is 1). */
export const SECONDARY_LEVEL = 0.45

/** The levels of one exercise: its main muscle fully lit, the ones that help dimmer. */
export function exerciseLevels(
  main: MuscleGroup,
  secondary: readonly MuscleGroup[],
): MuscleLevels {
  const levels: MuscleLevels = {}
  for (const muscle of secondary) {
    levels[muscle] = SECONDARY_LEVEL
  }
  levels[main] = 1
  return levels
}

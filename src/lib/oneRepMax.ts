/** Above this many reps the formula is a guess (60 kg x 20 is not a 100 kg single). */
export const MAX_ONE_REP_MAX_REPS = 12

/**
 * Estimated 1RM (maximum load for 1 repetition), Epley formula:
 *
 *     1RM = load * (1 + reps / 30)
 *
 * Used to compare sets with different loads and reps (is 100 kg x 5 "worth" more than
 * 105 kg x 1? Yes: 116.7 vs 105), which is how personal records are detected.
 * - `reps === 1`: the load itself (a 1-rep set IS the 1RM; the formula would give 103.3 for 100 x 1).
 * - `reps <= 0` or `weightKg <= 0`: 0 (invalid set, does not count).
 * - more than `MAX_ONE_REP_MAX_REPS`: 0 (no honest estimate; records and charts use the
 *   reps themselves there).
 * - Rounded to 1 decimal place.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0 || reps > MAX_ONE_REP_MAX_REPS) {
    return 0
  }
  if (reps === 1) {
    return weightKg
  }
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

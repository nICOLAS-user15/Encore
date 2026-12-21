import { describe, expect, it } from 'vitest'
import { resolveWeeklyGoal, weeklyGoalProgress } from './weeklyGoal'

/** Local date at 18:00 (November 2026: the 23rd is a Monday). */
const at = (month: number, day: number) => new Date(2026, month, day, 18, 0).getTime()
const NOW = new Date(2026, 10, 25, 20, 0).getTime() // Wednesday, November 25

/** Workouts with no goal kept (as before the field existed), one hour long. */
const plain = (starts: number[]) =>
  starts.map((startedAt) => ({ startedAt, endedAt: startedAt + 3_600_000 }))

describe('weeklyGoalProgress', () => {
  it('counts this week from Monday', () => {
    const starts = [at(10, 22), at(10, 23), at(10, 25)] // Sunday (last week), Mon, Wed

    expect(weeklyGoalProgress(plain(starts), 3, NOW)).toMatchObject({ done: 2, goal: 3 })
  })

  it('a week not met yet keeps the streak of the previous weeks alive', () => {
    const starts = [
      at(10, 9),
      at(10, 11),
      at(10, 13), // week of the 9th: 3
      at(10, 16),
      at(10, 18),
      at(10, 20), // week of the 16th: 3
      at(10, 23), // this week: 1 so far
    ]

    expect(weeklyGoalProgress(plain(starts), 3, NOW).streakWeeks).toBe(2)
  })

  it('this week counts in the streak once the goal is met', () => {
    const starts = [at(10, 16), at(10, 18), at(10, 23), at(10, 24)]

    expect(weeklyGoalProgress(plain(starts), 2, NOW).streakWeeks).toBe(2)
  })

  it('a missed week breaks the streak', () => {
    const starts = [
      at(10, 2),
      at(10, 4), // week of the 2nd: met
      at(10, 10), // week of the 9th: missed
      at(10, 16),
      at(10, 18), // week of the 16th: met
    ]

    expect(weeklyGoalProgress(plain(starts), 2, NOW).streakWeeks).toBe(1)
  })

  it('with no workouts there is no streak', () => {
    expect(weeklyGoalProgress([], 3, NOW)).toEqual({
      done: 0,
      goal: 3,
      streakWeeks: 0,
      bestStreakWeeks: 0,
    })
  })
})

describe('a streak that does not change when the goal does', () => {
  /** A workout on that day, finished with `goal` in force. */
  const kept = (month: number, day: number, goal: number) => ({
    startedAt: at(month, day),
    endedAt: at(month, day) + 3_600_000,
    weeklyGoal: goal,
  })
  // Two past weeks of 3 workouts with a goal of 3, then nothing yet this week.
  const twoWeeksOfThree = [
    kept(10, 9, 3),
    kept(10, 11, 3),
    kept(10, 13, 3),
    kept(10, 16, 3),
    kept(10, 18, 3),
    kept(10, 20, 3),
  ]

  it('raising the goal today keeps the weeks met under the old goal', () => {
    expect(weeklyGoalProgress(twoWeeksOfThree, 5, NOW).streakWeeks).toBe(2)
  })

  it('lowering the goal today does not turn a missed week into a met one', () => {
    // Goal 5 back then, 3 done: missed, even with a goal of 3 today.
    const missedUnderFive = [kept(10, 16, 5), kept(10, 18, 5), kept(10, 20, 5)]
    expect(weeklyGoalProgress(missedUnderFive, 3, NOW).streakWeeks).toBe(0)
  })

  it('a week is judged by the goal its LAST finished workout kept', () => {
    // Monday under 4, changed to 2 before Friday: 2 workouts meet it.
    const week = [kept(10, 16, 4), kept(10, 20, 2)]
    expect(weeklyGoalProgress(week, 4, NOW).streakWeeks).toBe(1)
  })

  it('this week always uses the goal of today', () => {
    const thisWeek = [kept(10, 23, 2), kept(10, 24, 2)]
    expect(weeklyGoalProgress(thisWeek, 3, NOW)).toMatchObject({
      done: 2,
      streakWeeks: 0,
    })
    expect(weeklyGoalProgress(thisWeek, 2, NOW).streakWeeks).toBe(1)
  })

  it('the best streak is the longest run ever; this week not met yet does not end it', () => {
    const history = [
      // Four weeks in a row in October (goal 1)...
      kept(9, 5, 1),
      kept(9, 12, 1),
      kept(9, 19, 1),
      kept(9, 26, 1),
      // ...a week off, then two in November, and this week not met yet.
      kept(10, 9, 1),
      kept(10, 16, 1),
    ]
    // November's two weeks are still a streak: this week is not over.
    expect(weeklyGoalProgress(history, 1, NOW)).toMatchObject({
      streakWeeks: 2,
      bestStreakWeeks: 4,
    })
    // A higher goal today changes neither: the past weeks keep their own goal.
    expect(weeklyGoalProgress([...history, kept(10, 23, 2)], 2, NOW)).toMatchObject({
      streakWeeks: 2,
      bestStreakWeeks: 4,
    })
  })
})

describe('resolveWeeklyGoal', () => {
  it('automatic: one workout per routine of the split (Upper/Lower with 4 = 4)', () => {
    expect(resolveWeeklyGoal(null, 4)).toBe(4)
    expect(resolveWeeklyGoal(null, 3)).toBe(3)
  })

  it('automatic stays within a week (at most 7) and has a fallback with no routines', () => {
    expect(resolveWeeklyGoal(null, 9)).toBe(7)
    expect(resolveWeeklyGoal(null, 0)).toBe(3)
  })

  it('a goal chosen in Settings wins', () => {
    expect(resolveWeeklyGoal(5, 4)).toBe(5)
  })
})

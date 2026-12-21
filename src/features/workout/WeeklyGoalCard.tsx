import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { AnimatedNumber } from '../../ui/AnimatedNumber'
import type { WeeklyGoalProgress } from './weeklyGoal'

type WeeklyGoalCardProps = {
  progress: WeeklyGoalProgress
  /**
   * The welcome when the app opens (src/app/welcome.ts): when the card rises,
   * in ms. Then the count runs up from 0 and the segments fill after it. Absent = no welcome.
   */
  welcomeAt?: number
}

/**
 * "This week · 2 of 3 workouts" with one segment per workout of the goal, and the streak
 * of weeks on target. Filled segments use the text color (like a completed ✓): the accent
 * stays for the screen's main action and for records.
 */
export function WeeklyGoalCard({ progress, welcomeAt }: WeeklyGoalCardProps) {
  const { t } = useI18n()
  const { done, goal, streakWeeks, bestStreakWeeks } = progress
  // The streak, and the longest one ever when it is longer (equal: the streak says it all).
  const streakLine = [
    streakWeeks > 0 ? t.workout.weeklyGoal.streak(streakWeeks) : null,
    bestStreakWeeks > streakWeeks ? t.workout.weeklyGoal.best(bestStreakWeeks) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const welcome = welcomeAt !== undefined
  // The segments start filling once the card has risen.
  const fillAt = welcome ? welcomeAt + 200 : 0

  return (
    <section
      aria-label={t.workout.weeklyGoal.label}
      className={cn(
        'flex flex-col gap-2 lg:rounded-md lg:bg-surface lg:p-6 lg:shadow-card',
        welcome && 'animate-welcome-in',
      )}
      style={welcome ? { animationDelay: `${welcomeAt}ms` } : undefined}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-medium text-muted">
          {t.workout.weeklyGoal.thisWeek}
        </h2>
        <p className="font-display text-xl font-bold tabular-nums">
          {welcome ? (
            <AnimatedNumber
              value={done}
              delayMs={fillAt}
              format={(value) => t.workout.weeklyGoal.progress(value, goal)}
            />
          ) : (
            t.workout.weeklyGoal.progress(done, goal)
          )}
        </p>
      </div>
      <div
        aria-hidden="true"
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${goal}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: goal }, (_, index) => (
          <div key={index} className="h-1.5 rounded-sm bg-line">
            {index < done && (
              <div
                className="h-full origin-left animate-grow-x rounded-sm bg-text"
                style={{ animationDelay: `${fillAt + index * 80}ms` }}
              />
            )}
          </div>
        ))}
      </div>
      {streakLine && (
        <p
          className={cn('text-sm text-muted', welcome && 'animate-welcome-in')}
          style={
            welcome ? { animationDelay: `${fillAt + done * 80 + 100}ms` } : undefined
          }
        >
          {streakLine}
        </p>
      )}
    </section>
  )
}

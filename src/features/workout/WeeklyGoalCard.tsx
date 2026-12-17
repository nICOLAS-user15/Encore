import { useI18n } from '../../i18n/context'
import type { WeeklyGoalProgress } from './weeklyGoal'

/**
 * "This week · 2 of 3 workouts" with one segment per workout of the goal, and the streak
 * of weeks on target. Filled segments use the text color (like a completed ✓): the accent
 * stays for the screen's main action and for records.
 */
export function WeeklyGoalCard({ progress }: { progress: WeeklyGoalProgress }) {
  const { t } = useI18n()
  const { done, goal, streakWeeks } = progress

  return (
    <section
      aria-label={t.workout.weeklyGoal.label}
      className="flex flex-col gap-2 lg:rounded-md lg:bg-surface lg:p-6 lg:shadow-card"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-medium text-muted">
          {t.workout.weeklyGoal.thisWeek}
        </h2>
        <p className="font-display text-xl font-bold tabular-nums">
          {t.workout.weeklyGoal.progress(done, goal)}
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
                style={{ animationDelay: `${index * 80}ms` }}
              />
            )}
          </div>
        ))}
      </div>
      {streakWeeks > 0 && (
        <p className="text-sm text-muted">{t.workout.weeklyGoal.streak(streakWeeks)}</p>
      )}
    </section>
  )
}

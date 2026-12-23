import { useState } from 'react'
import { db } from '../../db/db'
import type { ExerciseGoal, ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { MAX_LOAD_KG } from '../../lib/limits'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { useAction } from '../../ui/toastContext'
import { setExerciseGoal } from '../settings/settingsRepository'
import {
  bestOneRepMax,
  GOAL_STEP_KG,
  goalProgress,
  minGoalKg,
  newGoal,
  suggestGoalKg,
  type GoalProjection,
} from './exerciseGoal'
import type { ExerciseSession } from './exerciseHistory'

type ExerciseGoalCardProps = {
  exerciseId: ID
  /** The goal saved for this exercise, if any. */
  goal: ExerciseGoal | undefined
  sessions: ExerciseSession[]
}

/**
 * The goal of an exercise on its progress screen: how far the estimated 1RM is from it, a
 * bar from where the goal started, and when it should be reached at the current pace. Once
 * reached it says when, and offers the next one. Everything in the text colour: the
 * screen's red belongs to records.
 */
export function ExerciseGoalCard({ exerciseId, goal, sessions }: ExerciseGoalCardProps) {
  const { t, format } = useI18n()
  const run = useAction()
  // Minute precision: the forecast is a month, not a moment.
  const now = useNow(60_000)
  const [editing, setEditing] = useState(false)
  const kg = (value: number) => `${format.decimal(value)} ${t.common.kg}`
  const best = bestOneRepMax(sessions)
  const progress = goal ? goalProgress(goal, sessions, now) : null
  const reachedAt = progress?.reachedAt ?? null

  function save(targetKg: number | null) {
    setEditing(false)
    void run(() =>
      setExerciseGoal(
        db,
        exerciseId,
        targetKg === null ? null : newGoal(targetKg, best, Date.now()),
      ),
    )
  }

  const forecast = (projection: GoalProjection): string => {
    switch (projection.kind) {
      case 'date':
        return t.exercises.goal.onPace(format.monthYear(new Date(projection.at)))
      case 'flat':
        return t.exercises.goal.flat
      case 'far':
        return t.exercises.goal.far
      case 'tooFew':
        return t.exercises.goal.tooFew
    }
  }

  let body = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-40 flex-1 text-sm text-muted">{t.exercises.goal.none}</p>
      <Button onClick={() => setEditing(true)}>{t.exercises.goal.set}</Button>
    </div>
  )
  if (goal && progress) {
    const percent = Math.round(progress.fraction * 100)
    body = (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-display text-3xl leading-tight font-bold whitespace-nowrap tabular-nums">
            {t.exercises.goal.progress(kg(progress.currentKg), kg(goal.targetKg))}
          </p>
          {reachedAt === null && (
            <p className="text-sm text-muted tabular-nums">
              {t.exercises.goal.left(kg(goal.targetKg - progress.currentKg))}
            </p>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={t.exercises.goal.bar(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 rounded-sm bg-line"
        >
          <div
            className="h-full origin-left animate-grow-x rounded-sm bg-text"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-40 flex-1 text-sm">
            {reachedAt === null
              ? progress.projection && forecast(progress.projection)
              : t.exercises.goal.reached(format.longDate(reachedAt))}
          </p>
          <Button
            variant="ghost"
            className="-mr-3 px-3!"
            onClick={() => setEditing(true)}
          >
            {reachedAt === null ? t.exercises.goal.change : t.exercises.goal.another}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-muted">{t.exercises.goal.title}</h2>
      {body}
      {/* A tap outside must not throw a typed value away (same as the set editor). */}
      <Sheet
        open={editing}
        title={t.exercises.goal.editorTitle}
        onClose={() => setEditing(false)}
        dismissOnBackdrop={false}
      >
        <GoalForm
          // A goal already reached starts the next one from the best so far.
          initialKg={goal && reachedAt === null ? goal.targetKg : suggestGoalKg(best)}
          minKg={minGoalKg(best)}
          canRemove={goal !== undefined}
          onSave={save}
        />
      </Sheet>
    </Card>
  )
}

function GoalForm({
  initialKg,
  minKg,
  canRemove,
  onSave,
}: {
  initialKg: number
  /** One step above the best so far: a goal already met is not a goal. */
  minKg: number
  canRemove: boolean
  /** `null` removes the goal. */
  onSave: (targetKg: number | null) => void
}) {
  const { t } = useI18n()
  const [value, setValue] = useState(Math.max(minKg, initialKg))
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <NumberStepper
          label={t.exercises.goal.field}
          unit={t.common.kg}
          step={GOAL_STEP_KG}
          min={minKg}
          max={MAX_LOAD_KG}
          value={value}
          onChange={setValue}
        />
        <p className="text-sm text-muted">{t.exercises.goal.hint}</p>
      </div>
      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          fullWidth
          onClick={() => onSave(Math.max(minKg, value))}
        >
          {t.common.save}
        </Button>
        {canRemove && (
          <Button variant="ghost" fullWidth onClick={() => onSave(null)}>
            {t.exercises.goal.remove}
          </Button>
        )}
      </div>
    </div>
  )
}

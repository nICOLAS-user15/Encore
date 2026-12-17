import { useState } from 'react'
import { Link } from 'react-router'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { Button } from '../../ui/Button'
import { EXERCISE_KINDS, exerciseKind, type ExerciseKind } from './exerciseKind'
import { isKnownAs, matchExercise, searchWords } from './exerciseSearch'

type ExerciseBrowserProps = {
  exercises: Exercise[]
  /** If passed, each exercise becomes a button ("pick exercise" mode). */
  onSelect?: (exercise: Exercise) => void
  /**
   * If passed, search offers "+ Criar" when the typed name does not exist in the
   * library. Receives the typed name.
   */
  onCreate?: (name: string) => void
  /** Starts filtered on this muscle group ("Trocar exercício": same muscle first). */
  initialGroup?: MuscleGroup
}

/**
 * Exercise list with three filters that add up: type (free/machines),
 * search (name, nickname or muscle) and muscle group.
 */
export function ExerciseBrowser({
  exercises,
  onSelect,
  onCreate,
  initialGroup,
}: ExerciseBrowserProps) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(initialGroup ?? null)
  // `null` = all types.
  const [kind, setKind] = useState<ExerciseKind | null>(null)

  const words = searchWords(query)
  const found = exercises.flatMap((exercise) => {
    const match = matchExercise(exercise, words)
    return match ? [{ exercise, nickname: match.nickname }] : []
  })
  const filtered = found.filter(
    ({ exercise }) =>
      (kind === null || exerciseKind(exercise.equipment) === kind) &&
      (group === null || exercise.muscleGroup === group),
  )

  // Only offers to create if nothing has that name or nickname yet: over the WHOLE list,
  // not the filtered one, so a group filter does not hide the duplicate.
  const typedName = query.trim().replace(/\s+/g, ' ')
  const canCreate =
    onCreate !== undefined &&
    typedName !== '' &&
    !exercises.some((exercise) => isKnownAs(exercise, typedName))

  return (
    // @container: the same browser fills a whole page or a dialog; its columns follow the
    // space it really has, not the window.
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-col gap-4 @3xl:flex-row-reverse @3xl:*:flex-1">
        {/* Type selector: three joined parts, the selected one in inverted colors. */}
        <div
          role="group"
          aria-label={t.exercises.kindLabel}
          className="grid grid-cols-3 rounded-sm border border-line-strong"
        >
          <KindButton active={kind === null} onClick={() => setKind(null)}>
            {t.exercises.kinds.all}
          </KindButton>
          {EXERCISE_KINDS.map((item) => (
            <KindButton key={item} active={kind === item} onClick={() => setKind(item)}>
              {t.exercises.kinds[item]}
            </KindButton>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.exercises.search}
          aria-label={t.exercises.search}
          className="min-h-12 w-full rounded-sm border border-line-strong bg-background px-3 text-text placeholder:text-muted focus:border-text"
        />
      </div>

      {canCreate && (
        <Button fullWidth onClick={() => onCreate(typedName)}>
          {t.exercises.createNamed(typedName)}
        </Button>
      )}

      {/* Filters: scroll sideways on mobile. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 @3xl:mx-0 @3xl:flex-wrap @3xl:px-0">
        <FilterChip active={group === null} onClick={() => setGroup(null)}>
          {t.exercises.all}
        </FilterChip>
        {MUSCLE_GROUPS.map((item) => (
          <FilterChip key={item} active={group === item} onClick={() => setGroup(item)}>
            {t.muscleGroups[item]}
          </FilterChip>
        ))}
      </div>

      {filtered.length > 0 ? (
        <GroupedList items={filtered} onSelect={onSelect} />
      ) : found.length > 0 ? (
        // The search did find it, under another filter: say so, or it gets created twice.
        <div className="flex flex-col items-center gap-4 py-8 text-center text-muted">
          <p>{t.exercises.hiddenByFilters(found.length)}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setKind(null)
              setGroup(null)
            }}
          >
            {t.exercises.clearFilters}
          </Button>
        </div>
      ) : (
        <p className="py-8 text-center text-muted">{t.exercises.noResults}</p>
      )}
    </div>
  )
}

function KindButton({ active, onClick, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-12 px-2 font-display text-base font-semibold',
        active
          ? 'bg-text text-background'
          : 'text-muted hover:text-text active:text-text',
      )}
    >
      {children}
    </button>
  )
}

type FilterChipProps = {
  active: boolean
  onClick: () => void
  children: string
}

function FilterChip({ active, onClick, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-12 shrink-0 rounded-sm border px-4 text-sm font-semibold',
        // Active = inverted colors (light on dark), without using the accent.
        active ? 'border-text bg-text text-background' : 'border-line-strong text-muted',
      )}
    >
      {children}
    </button>
  )
}

type FoundExercise = {
  exercise: Exercise
  /** Nickname the search matched, when the name does not explain the result. */
  nickname: string | null
}

type GroupedListProps = {
  items: FoundExercise[]
  onSelect?: (exercise: Exercise) => void
}

function GroupedList({ items, onSelect }: GroupedListProps) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-8">
      {MUSCLE_GROUPS.map((group) => {
        const ofGroup = items.filter(({ exercise }) => exercise.muscleGroup === group)
        if (ofGroup.length === 0) {
          return null
        }
        return (
          <section key={group} aria-label={t.muscleGroups[group]}>
            <h2 className="flex items-baseline justify-between border-b border-text pb-1 font-display text-xl font-bold uppercase">
              {t.muscleGroups[group]}
              <span className="font-sans text-sm font-semibold text-muted tabular-nums">
                {ofGroup.length}
              </span>
            </h2>
            <ul className="gap-x-10 @2xl:grid @2xl:grid-cols-2 @5xl:grid-cols-3">
              {ofGroup.map(({ exercise, nickname }) => (
                <li key={exercise.id} className="border-b border-line">
                  <ExerciseRow
                    exercise={exercise}
                    nickname={nickname}
                    onSelect={onSelect}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

type ExerciseRowProps = FoundExercise & {
  onSelect?: (exercise: Exercise) => void
}

function ExerciseRow({ exercise, nickname, onSelect }: ExerciseRowProps) {
  const { t, exerciseName } = useI18n()
  const content = (
    <>
      <span className="flex min-w-0 flex-col py-2">
        <span className="font-medium">{exerciseName(exercise)}</span>
        {nickname !== null && (
          <span className="text-sm text-muted">{t.exercises.alsoCalled(nickname)}</span>
        )}
      </span>
      <span className="shrink-0 text-sm text-muted">
        {t.equipment[exercise.equipment]}
      </span>
    </>
  )
  const classes = 'flex min-h-14 w-full items-center justify-between gap-4 text-left'

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(exercise)}
        className={cn(classes, 'hover:bg-background active:bg-background')}
      >
        {content}
      </button>
    )
  }
  // Browsing (Exercises tab): the row opens the exercise's progress.
  return (
    <Link
      to={`/exercicios/${exercise.id}`}
      className={cn(classes, 'hover:bg-background active:bg-background')}
    >
      {content}
    </Link>
  )
}

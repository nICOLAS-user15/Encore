import { Link } from 'react-router'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { useEntryState } from '../../app/entryMemory'
import { useReplaceDetail } from '../../app/useReplaceDetail'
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
  /** The exercise open next to the list (wide windows): marked, and replaced by the next one. */
  currentId?: string
  /** Going back to this page finds the search and the filters as they were left. */
  remember?: boolean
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
  currentId,
  remember = false,
  initialGroup,
}: ExerciseBrowserProps) {
  const { t } = useI18n()
  const [query, setQuery] = useEntryState(remember ? 'search' : null, '')
  const [group, setGroup] = useEntryState<MuscleGroup | null>(
    remember ? 'group' : null,
    initialGroup ?? null,
  )
  // `null` = all types.
  const [kind, setKind] = useEntryState<ExerciseKind | null>(
    remember ? 'kind' : null,
    null,
  )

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

      {/* Filters: scroll sideways under a finger; with a mouse (no sideways swipe) they wrap,
          smaller, so every group can be reached. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 pointer-fine:mx-0 pointer-fine:flex-wrap pointer-fine:gap-1.5 pointer-fine:px-0 @3xl:mx-0 @3xl:flex-wrap @3xl:px-0">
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
        <GroupedList items={filtered} onSelect={onSelect} currentId={currentId} />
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
        'min-h-12 px-2 font-display text-base font-semibold transition-colors duration-100',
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
        'min-h-12 shrink-0 rounded-sm border px-4 text-sm font-semibold transition-colors duration-100 pointer-fine:min-h-9 pointer-fine:px-3',
        // Active = inverted colors (light on dark), without using the accent.
        active
          ? 'border-text bg-text text-background'
          : 'border-line-strong text-muted hover:border-text active:border-text hover:text-text active:text-text',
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
  currentId?: string
}

function GroupedList({ items, onSelect, currentId }: GroupedListProps) {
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
            <h2
              className={cn(
                'flex items-baseline justify-between border-b border-text pb-1 font-display text-xl font-bold uppercase',
                // In the picker the list scrolls inside its sheet, not under the page's header.
                !onSelect && 'sticky-heading',
              )}
            >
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
                    currentId={currentId}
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
  currentId?: string
}

function ExerciseRow({ exercise, nickname, onSelect, currentId }: ExerciseRowProps) {
  const { t, exerciseName } = useI18n()
  const replaceDetail = useReplaceDetail()
  const isCurrent = exercise.id === currentId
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
      {...(currentId !== undefined && replaceDetail)}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        classes,
        // The mark goes in the margin of the row: the names stay aligned.
        isCurrent
          ? 'bg-surface-high shadow-[inset_2px_0_0_var(--color-text)] px-3'
          : 'hover:bg-surface active:bg-surface',
      )}
    >
      {content}
    </Link>
  )
}

import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useOutlet, useParams } from 'react-router'
import { ListDetail } from '../../app/ListDetail'
import { db } from '../../db/db'
import { listActiveExercises } from '../../db/queries'
import { useI18n } from '../../i18n/context'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { EmptyState } from '../../ui/EmptyState'
import { ExerciseIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { ExerciseBrowser } from './ExerciseBrowser'

/**
 * Route /exercicios: the library. An open exercise (/exercicios/:exerciseId) takes its place
 * on a phone; on a wide window it opens next to the list, which keeps its search and filters.
 */
export function ExercisesScreen() {
  const detail = useOutlet()
  const desktop = useIsDesktop()
  // On a phone the list is not there behind the exercise: it must not read the library either.
  return detail && !desktop ? detail : <ExerciseLibrary detail={detail} />
}

function ExerciseLibrary({ detail }: { detail: ReactNode }) {
  const { t, language } = useI18n()
  const { exerciseId } = useParams()
  // useLiveQuery re-runs the query when the table changes (or the language, via the deps list)
  // and returns `undefined` until the first read finishes.
  const exercises = useLiveQuery(() => listActiveExercises(db, language), [language])

  let content = <SkeletonList heightClass="h-14" count={6} /> // loading
  if (exercises && exercises.length === 0) {
    content = (
      <EmptyState
        icon={<ExerciseIcon />}
        title={t.exercises.emptyTitle}
        description={t.exercises.emptyDescription}
      />
    )
  } else if (exercises) {
    content = <ExerciseBrowser exercises={exercises} currentId={exerciseId} remember />
  }

  return (
    <>
      <ScreenHeader
        title={t.exercises.title}
        eyebrow={exercises ? t.exercises.count(exercises.length) : undefined}
      />
      <ListDetail
        list={content}
        detail={detail}
        detailId={exerciseId}
        listReady={exercises !== undefined}
      />
    </>
  )
}

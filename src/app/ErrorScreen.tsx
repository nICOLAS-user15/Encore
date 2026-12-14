import { useRouteError } from 'react-router'
import { useI18n } from '../i18n/context'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { BarbellIcon } from '../ui/icons'
import { START_PATH } from './startPage'

type ErrorScreenProps = {
  /** Extra technical message (not shown to the user; goes to the console). */
  error?: unknown
  /** `true` = the local database did not open (nothing will work until it is resolved). */
  database?: boolean
  /** Leaves the broken screen for the start page. Default: a full load of /treino. */
  onGoToStart?: () => void
}

/**
 * A full page load, not a router navigation: the router may be what broke. Opening the
 * app from scratch always lands on the start page (see `startPage.ts`).
 */
function loadStartPage() {
  window.location.assign(START_PATH)
}

/** Error screen: shows something useful instead of a blank screen (or the default error page in English). */
export function ErrorScreen({
  error,
  database = false,
  onGoToStart = loadStartPage,
}: ErrorScreenProps) {
  const { t } = useI18n()
  // Reloading keeps the URL, so a screen that always crashes would be a dead end without
  // this way out. Useless when the database is down, or when the start page is the one
  // that broke.
  const canLeave = !database && window.location.pathname !== START_PATH
  if (error !== undefined) {
    console.error(error)
  }
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-8">
      <EmptyState
        icon={<BarbellIcon />}
        title={t.errors.title}
        description={database ? t.errors.databaseDescription : t.errors.description}
        action={
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => window.location.reload()}>
              {t.errors.reload}
            </Button>
            {canLeave && <Button onClick={onGoToStart}>{t.errors.goToStart}</Button>}
          </div>
        }
      />
    </div>
  )
}

/** Version for the routes' `errorElement` (reads the error thrown during rendering). */
export function RouteErrorScreen() {
  return <ErrorScreen error={useRouteError()} />
}

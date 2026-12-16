import { Link, useLocation, useNavigate } from 'react-router'
import { useI18n } from '../i18n/context'
import { cn } from '../lib/cn'
import { ArrowLeftIcon, MenuIcon, SettingsIcon } from '../ui/icons'
import { HeaderEdgeSlot, HeaderTitleSlot } from '../ui/ScreenHeader'
import { isFirstPage } from './routeHandle'

const iconButtonClasses =
  'flex size-12 shrink-0 items-center justify-center text-text active:text-muted [&>svg]:size-6'

type TopBarProps = {
  /** If set, the screen is an inner one: shows "Voltar" (and this is the fallback destination). */
  backTo?: string
  onOpenMenu: () => void
}

/**
 * The app's only header line, always in view: menu, the screen's title (it arrives from
 * `ScreenHeader`) and settings; on inner screens, the back arrow and the title.
 */
export function TopBar({ backTo, onOpenMenu }: TopBarProps) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()

  function goBack() {
    // First page of the session (e.g. the app opened straight here, or on the workout
    // in progress). There is nowhere to "go back" to, so we go to the parent screen.
    if (isFirstPage(location) && backTo) {
      void navigate(backTo, { replace: true })
    } else {
      void navigate(-1)
    }
  }

  return (
    // pt-safe: on iPhone, the bar starts below the notch / clock.
    <header className="header-surface pt-safe sticky top-0 z-10 border-b border-line">
      <div
        className={cn('flex min-h-14 items-center gap-1 pl-1', backTo ? 'pr-4' : 'pr-1')}
      >
        {backTo ? (
          <button
            type="button"
            onClick={goBack}
            aria-label={t.common.back}
            className={iconButtonClasses}
          >
            <ArrowLeftIcon />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={t.app.openMenu}
            className={iconButtonClasses}
          >
            <MenuIcon />
          </button>
        )}
        <HeaderTitleSlot />
        {!backTo && (
          <Link
            to="/configuracoes"
            aria-label={t.app.settings}
            className={iconButtonClasses}
          >
            <SettingsIcon />
          </Link>
        )}
      </div>
      <HeaderEdgeSlot />
    </header>
  )
}

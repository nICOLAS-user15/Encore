import { Link } from 'react-router'
import { useI18n } from '../i18n/context'
import { cn } from '../lib/cn'
import { ArrowLeftIcon, MenuIcon, SettingsIcon } from '../ui/icons'
import { HeaderEdgeSlot, HeaderTitleSlot } from '../ui/ScreenHeader'
import { useGoBack } from './useGoBack'

const iconButtonClasses =
  'flex size-12 shrink-0 items-center justify-center text-text hover:text-muted active:text-muted [&>svg]:size-6'

type TopBarProps = {
  /** If set, the screen is an inner one: shows "Voltar" (and this is the fallback destination). */
  backTo?: string
  onOpenMenu: () => void
}

/**
 * The only header line on phones and tablets (wide windows use `SiteHeader`), always in view: menu, the screen's title (it arrives from
 * `ScreenHeader`) and settings; on inner screens, the back arrow and the title.
 */
export function TopBar({ backTo, onOpenMenu }: TopBarProps) {
  const { t } = useI18n()
  const goBack = useGoBack(backTo)

  return (
    // pt-safe: on iPhone, the bar starts below the notch / clock.
    <header className="header-surface pt-safe sticky top-0 z-10 border-b border-line">
      <div
        className={cn(
          'mx-auto flex min-h-14 max-w-xl items-center gap-1 pl-1 md:max-w-3xl',
          backTo ? 'pr-4' : 'pr-1',
        )}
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

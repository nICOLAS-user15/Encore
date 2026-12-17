import { Link, Navigate, useParams } from 'react-router'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { useNow } from '../../lib/useNow'
import { ArrowRightIcon } from '../../ui/icons'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { SkeletonList } from '../../ui/Skeleton'
import { settingsSections, type SettingsSection } from './settingsSections'
import { useSettings } from './useSettings'

/**
 * Settings (routes /configuracoes and /configuracoes/:section).
 *
 * On a phone it is two steps: the list of subjects, then the page of the one chosen (with
 * "Voltar"). On a wide window both fit, so the list stays on the left and the subject opens
 * next to it, as in the settings of any site; with no subject in the address the first one
 * is shown. `useIsDesktop` decides it because the list must not exist twice.
 */
export function SettingsScreen() {
  const { t, format } = useI18n()
  const { section } = useParams()
  const { settings, loaded } = useSettings()
  const desktop = useIsDesktop()
  const now = useNow(60_000)

  const sections = settingsSections(settings, t, format.decimal, now)
  const current = sections.find((item) => item.slug === section)

  if (section !== undefined && !current) {
    return <Navigate to="/configuracoes" replace />
  }
  // The summaries come from the saved settings: never flash the default values.
  if (!loaded) {
    return (
      <>
        <ScreenHeader title={t.settings.title} />
        <div className="px-4 py-6">
          <SkeletonList heightClass="h-16" count={6} />
        </div>
      </>
    )
  }

  if (desktop) {
    const shown = current ?? sections[0]
    return (
      <>
        <ScreenHeader title={t.settings.title} />
        <div className="grid grid-cols-[20rem_minmax(0,1fr)] items-start gap-12 px-4 py-6">
          <SectionList sections={sections} currentSlug={shown.slug} />
          <section className="max-w-2xl">
            <h2 className="mb-4 border-b border-line pb-2 font-display text-3xl leading-tight font-bold uppercase">
              {shown.title}
            </h2>
            <SectionBody section={shown} />
          </section>
        </div>
      </>
    )
  }

  if (!current) {
    return (
      <>
        <ScreenHeader title={t.settings.title} />
        <div className="px-4 py-6">
          <SectionList sections={sections} />
        </div>
      </>
    )
  }
  return (
    <>
      <ScreenHeader title={current.title} />
      <div className="px-4 py-6">
        <SectionBody section={current} />
      </div>
    </>
  )
}

function SectionBody({ section }: { section: SettingsSection }) {
  return (
    <>
      {section.hint && <p className="mb-4 text-sm text-muted">{section.hint}</p>}
      {section.content}
    </>
  )
}

type SectionListProps = {
  sections: SettingsSection[]
  /** The subject open next to the list (wide windows only). */
  currentSlug?: string
}

function SectionList({ sections, currentSlug }: SectionListProps) {
  const { t } = useI18n()
  const rowClasses =
    'press flex min-h-16 items-center justify-between gap-3 rounded-sm border px-4 py-2 [&>svg]:size-5 [&>svg]:shrink-0'
  return (
    <ul className="stagger flex flex-col gap-2">
      {sections.map((item) => {
        const isCurrent = item.slug === currentSlug
        return (
          <li key={item.slug}>
            <Link
              to={`/configuracoes/${item.slug}`}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                rowClasses,
                // The open subject is marked by its tone, not by the accent (navigation never is).
                isCurrent
                  ? 'border-text bg-surface-high'
                  : 'border-line-strong bg-surface hover:border-text active:border-text',
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="font-display text-lg leading-tight font-semibold">
                  {item.title}
                </span>
                <span className="text-sm text-muted">{item.summary}</span>
              </span>
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </li>
        )
      })}
      <li>
        <Link
          to="/sobre"
          className={cn(
            rowClasses,
            'border-line-strong bg-surface hover:border-text active:border-text',
          )}
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-lg leading-tight font-semibold">
              {t.about.menuItem}
            </span>
            <span className="text-sm text-muted tabular-nums">
              {t.about.version(__APP_VERSION__)}
            </span>
          </span>
          <ArrowRightIcon aria-hidden="true" />
        </Link>
      </li>
    </ul>
  )
}

import type { ReactNode } from 'react'
import type { AppSettings } from './settingsRepository'
import type { Messages } from '../../i18n/pt'
import { formatClock } from '../../lib/time'
import { BackupSection } from './BackupSection'
import { daysSince } from './backupReminder'
import { LANGUAGE_OPTIONS } from './languages'
import {
  LanguagePanel,
  PlatesPanel,
  WeeklyGoalPanel,
  WeightStepsPanel,
  WorkoutPanel,
} from './settingsPanels'

/*
 * Settings is a short list of subjects; each one opens on its own page
 * (/configuracoes/<slug>). It used to be one form three screens tall, with 30 buttons for
 * the load steps alone: finding the backup meant scrolling past all of them.
 */

export type SettingsSection = {
  /** Last piece of the address. Portuguese, like every route (they are part of installed apps). */
  slug: string
  title: string
  /** The current value in a few words, shown in the list so most visits need no tap. */
  summary: string
  /** Supporting text at the top of the page. */
  hint?: string
  content: ReactNode
}

/** Where the backup lives: other screens link straight to it. */
export const BACKUP_SETTINGS_PATH = '/configuracoes/backup'

export function settingsSections(
  settings: AppSettings,
  t: Messages,
  formatDecimal: (value: number) => string,
  now: number,
): SettingsSection[] {
  const kg = (value: number) => `${formatDecimal(value)} ${t.common.kg}`
  return [
    {
      slug: 'idioma',
      title: t.settings.language,
      summary:
        LANGUAGE_OPTIONS.find((option) => option.value === settings.language)?.label ??
        '',
      content: <LanguagePanel />,
    },
    {
      slug: 'treino',
      title: t.settings.duringWorkout,
      summary: t.settings.summary.rest(formatClock(settings.restSeconds * 1000)),
      content: <WorkoutPanel />,
    },
    {
      slug: 'cargas',
      title: t.settings.weightSteps,
      summary: t.settings.summary.weightSteps,
      hint: t.settings.weightStepsHint,
      content: <WeightStepsPanel />,
    },
    {
      slug: 'anilhas',
      title: t.settings.plates.title,
      summary: t.settings.summary.plates(
        kg(settings.barWeightKg),
        settings.platesKg.length,
      ),
      hint: t.settings.plates.hint,
      content: <PlatesPanel />,
    },
    {
      slug: 'meta',
      title: t.settings.weeklyGoal,
      summary:
        settings.weeklyGoal === null
          ? t.settings.summary.goalAuto
          : t.settings.summary.goal(settings.weeklyGoal),
      hint: t.settings.weeklyGoalHint,
      content: <WeeklyGoalPanel />,
    },
    {
      slug: 'backup',
      title: t.settings.backup,
      summary: t.settings.lastBackup(
        settings.lastBackupAt === null ? null : daysSince(settings.lastBackupAt, now),
      ),
      hint: t.settings.backupHint,
      content: <BackupSection />,
    },
  ]
}

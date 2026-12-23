import { db } from '../../db/db'
import { LOADED_EQUIPMENT } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { formatClock } from '../../lib/time'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { useAction } from '../../ui/toastContext'
import { LANGUAGE_OPTIONS } from './languages'
import {
  BAR_WEIGHT_OPTIONS,
  PLATE_OPTIONS,
  REST_OPTIONS,
  updateSettings,
  WEEKLY_GOAL_OPTIONS,
  WEIGHT_STEP_OPTIONS,
} from './settingsRepository'
import { useSettings } from './useSettings'

/*
 * The content of each Settings subject (the list of subjects is in settingsSections.tsx).
 * Each tap saves at once (no "Salvar" button); the screen updates via useLiveQuery.
 */

function useSave() {
  const run = useAction()
  return (changes: Parameters<typeof updateSettings>[1]) =>
    void run(() => updateSettings(db, changes))
}

export function LanguagePanel() {
  const { settings } = useSettings()
  const save = useSave()
  return (
    <div className="grid grid-cols-2 gap-2">
      {LANGUAGE_OPTIONS.map((option) => (
        <OptionButton
          key={option.value}
          active={settings.language === option.value}
          onClick={() => save({ language: option.value })}
          lang={option.value}
        >
          {option.label}
        </OptionButton>
      ))}
    </div>
  )
}

/** Rest between sets and the screen: what the app does while a workout is on. */
export function WorkoutPanel() {
  const { t } = useI18n()
  const { settings } = useSettings()
  const save = useSave()
  return (
    <>
      <p className="mb-2 text-sm text-muted">{t.settings.restDuration}</p>
      <div className="grid grid-cols-4 gap-2">
        {REST_OPTIONS.map((seconds) => (
          <OptionButton
            key={seconds}
            active={settings.restSeconds === seconds}
            onClick={() => save({ restSeconds: seconds })}
          >
            {formatClock(seconds * 1000)}
          </OptionButton>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <ToggleRow
          label={t.settings.autoStartRest}
          checked={settings.autoStartRest}
          onChange={(autoStartRest) => save({ autoStartRest })}
        />
        <ToggleRow
          label={t.settings.restSound}
          checked={settings.restSound}
          onChange={(restSound) => save({ restSound })}
        />
        <ToggleRow
          label={t.settings.keepScreenOn}
          checked={settings.keepScreenOn}
          onChange={(keepScreenOn) => save({ keepScreenOn })}
        />
        <ToggleRow
          label={t.settings.wellhubShortcut}
          checked={settings.wellhubShortcut}
          onChange={(wellhubShortcut) => save({ wellhubShortcut })}
        />
      </div>
    </>
  )
}

export function WeightStepsPanel() {
  const { t, format } = useI18n()
  const { settings } = useSettings()
  const save = useSave()
  return (
    <>
      <p className="mb-3 text-sm text-muted">{t.settings.weightStepsHint}</p>
      <div className="flex flex-col gap-4">
        {LOADED_EQUIPMENT.map((equipment) => (
          <div key={equipment} role="group" aria-label={t.equipment[equipment]}>
            <p className="mb-1 font-medium">{t.equipment[equipment]}</p>
            <div className="grid grid-cols-3 gap-1">
              {WEIGHT_STEP_OPTIONS.map((step) => (
                <OptionButton
                  key={step}
                  active={settings.weightStepsKg[equipment] === step}
                  onClick={() =>
                    // Writes the whole object, changing only this equipment.
                    save({
                      weightStepsKg: { ...settings.weightStepsKg, [equipment]: step },
                    })
                  }
                >
                  {format.decimal(step)}
                </OptionButton>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

export function PlatesPanel() {
  const { t, format } = useI18n()
  const { settings } = useSettings()
  const save = useSave()
  return (
    <>
      <p className="mb-3 text-sm text-muted">{t.settings.plates.hint}</p>
      <div role="group" aria-label={t.settings.plates.bar} className="mb-4">
        <p className="mb-1 font-medium">{t.settings.plates.bar}</p>
        <div className="grid grid-cols-3 gap-1">
          {BAR_WEIGHT_OPTIONS.map((bar) => (
            <OptionButton
              key={bar}
              active={settings.barWeightKg === bar}
              onClick={() => save({ barWeightKg: bar })}
            >
              {`${format.decimal(bar)} ${t.common.kg}`}
            </OptionButton>
          ))}
        </div>
      </div>
      <div role="group" aria-label={t.settings.plates.available}>
        <p className="mb-1 font-medium">{t.settings.plates.available}</p>
        <div className="grid grid-cols-5 gap-1">
          {PLATE_OPTIONS.map((plate) => {
            const on = settings.platesKg.includes(plate)
            return (
              <OptionButton
                key={plate}
                active={on}
                onClick={() =>
                  save({
                    platesKg: on
                      ? settings.platesKg.filter((other) => other !== plate)
                      : [...settings.platesKg, plate].sort((a, b) => b - a),
                  })
                }
              >
                {format.decimal(plate)}
              </OptionButton>
            )
          })}
        </div>
      </div>
    </>
  )
}

export function WeeklyGoalPanel() {
  const { t } = useI18n()
  const { settings } = useSettings()
  const save = useSave()
  return (
    <>
      <p className="mb-2 text-sm text-muted">{t.settings.weeklyGoalHint}</p>
      <div className="grid grid-cols-4 gap-1">
        <OptionButton
          active={settings.weeklyGoal === null}
          onClick={() => save({ weeklyGoal: null })}
        >
          {t.settings.weeklyGoalAuto}
        </OptionButton>
        {WEEKLY_GOAL_OPTIONS.map((goal) => (
          <OptionButton
            key={goal}
            active={settings.weeklyGoal === goal}
            onClick={() => save({ weeklyGoal: goal })}
          >
            {String(goal)}
          </OptionButton>
        ))}
      </div>
    </>
  )
}

type ToggleRowProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** On/off row (role="switch": screen readers announce "on/off"). */
function ToggleRow({ label, checked, onChange }: ToggleRowProps) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center justify-between gap-4 rounded-sm border border-line-strong bg-surface px-4 text-left shadow-edge hover:border-text active:border-text"
    >
      <span className="font-medium">{label}</span>
      {/* aria-hidden: role="switch" + aria-checked already state the status; the badge is visual. */}
      <span
        aria-hidden="true"
        className={cn(
          'shrink-0 rounded-sm border px-2 py-0.5 text-xs font-bold',
          checked
            ? 'border-text bg-text text-background'
            : 'border-line-strong text-muted',
        )}
      >
        {checked ? t.settings.on : t.settings.off}
      </span>
    </button>
  )
}

type OptionButtonProps = {
  active: boolean
  onClick: () => void
  children: string
  /** Language of the button text (helps screen readers pronounce it correctly). */
  lang?: string
}

function OptionButton({ active, onClick, children, lang }: OptionButtonProps) {
  return (
    <ChoiceButton selected={active} onClick={onClick} lang={lang} className="px-1">
      {children}
    </ChoiceButton>
  )
}

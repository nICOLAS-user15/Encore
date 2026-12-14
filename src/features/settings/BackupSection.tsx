import { useRef, useState } from 'react'
import { db } from '../../db/db'
import { useI18n } from '../../i18n/context'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { ConfirmSheet } from '../../ui/ConfirmSheet'
import { Section } from '../../ui/Section'
import { Sheet } from '../../ui/Sheet'
import {
  BackupError,
  MAX_BACKUP_BYTES,
  countFinishedWorkouts,
  importBackup,
  parseBackup,
  replaceWithBackup,
  type Backup,
} from './backup'
import { daysSince } from './backupReminder'
import { exportMessage } from './exportMessage'
import { useBackupExport } from './useBackupExport'
import { useSettings } from './useSettings'

/** A file already read and checked, waiting for the user to say what to do with it. */
type PendingImport = {
  backup: Backup
  fileWorkouts: number
  localWorkouts: number
  /** `choose`: merge or replace? `confirm`: replacing erases what is here. */
  step: 'choose' | 'confirm'
}

/** Export and import the backup (JSON file). */
export function BackupSection() {
  const { t, format } = useI18n()
  const { settings, loaded } = useSettings()
  const now = useNow(60_000)
  // useRef keeps a reference to the hidden <input type="file">, to open it from the button.
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<PendingImport | null>(null)

  const backupExport = useBackupExport()

  async function handleExport() {
    const message = exportMessage(await backupExport.exportFile(), t)
    if (message) {
      setMessage(message)
    }
  }

  async function handleFile(file: File) {
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage(t.settings.importInvalid)
      return
    }
    setBusy(true)
    try {
      // Read and checked BEFORE asking: a file that is not a backup never gets a question.
      const backup = parseBackup(await file.text())
      setMessage(null)
      setPending({
        backup,
        fileWorkouts: countFinishedWorkouts(backup.tables.workouts),
        localWorkouts: countFinishedWorkouts(await db.workouts.toArray()),
        step: 'choose',
      })
    } catch (error) {
      explainFailure(error)
    } finally {
      setBusy(false)
    }
  }

  function explainFailure(error: unknown) {
    if (error instanceof BackupError && error.reason === 'newerVersion') {
      setMessage(t.settings.importNewer)
    } else if (error instanceof BackupError) {
      setMessage(t.settings.importInvalid)
    } else {
      // Database failure (e.g. no space): the import is a transaction, nothing was written.
      setMessage(t.settings.importFailed)
    }
  }

  /** Runs the chosen import. The sheet closes BEFORE the write (no second tap). */
  async function runImport(mode: 'merge' | 'replace') {
    const chosen = pending
    setPending(null)
    if (!chosen) {
      return
    }
    setBusy(true)
    try {
      if (mode === 'replace') {
        setMessage(t.settings.replaced(await replaceWithBackup(db, chosen.backup)))
        return
      }
      const result = await importBackup(db, chosen.backup)
      setMessage(t.settings.imported(result.added, result.updated, result.skipped))
    } catch (error) {
      explainFailure(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title={t.settings.backup} hint={t.settings.backupHint}>
      {/* min-h: the space already exists while loading, so nothing "jumps" on screen. */}
      <p className="mb-3 min-h-5 text-sm font-semibold">
        {loaded &&
          t.settings.lastBackup(
            settings.lastBackupAt === null ? null : daysSince(settings.lastBackupAt, now),
          )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button disabled={busy || backupExport.busy} onClick={() => void handleExport()}>
          {t.settings.exportBackup}
        </Button>
        <Button disabled={busy} onClick={() => fileInput.current?.click()}>
          {t.settings.importBackup}
        </Button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        aria-label={t.settings.importBackup}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Clears the field: choosing the same file again fires onChange again.
          event.target.value = ''
          if (file) {
            void handleFile(file)
          }
        }}
      />
      {/* role="status": screen readers announce the result. */}
      <p role="status" className="mt-3 min-h-6 text-sm">
        {message}
      </p>

      {/* One sheet at a time (a dialog inside another needs care): choose, then confirm. */}
      <Sheet
        open={pending?.step === 'choose'}
        title={t.settings.importTitle}
        // "close" also fires when this sheet gives way to the confirmation: only a
        // close while still choosing drops the file.
        onClose={() =>
          setPending((current) => (current?.step === 'choose' ? null : current))
        }
      >
        {pending && (
          <div className="flex flex-col gap-6">
            <p className="text-base leading-relaxed">
              {t.settings.importFile(
                format.longDate(pending.backup.exportedAt),
                pending.fileWorkouts,
              )}
            </p>
            <div className="flex flex-col gap-2">
              <Button variant="primary" fullWidth onClick={() => void runImport('merge')}>
                {t.settings.importMerge}
              </Button>
              <p className="text-sm text-muted">{t.settings.importMergeHint}</p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                fullWidth
                onClick={() => setPending({ ...pending, step: 'confirm' })}
              >
                {t.settings.importReplace}
              </Button>
              <p className="text-sm text-muted">{t.settings.importReplaceHint}</p>
            </div>
          </div>
        )}
      </Sheet>
      <ConfirmSheet
        open={pending?.step === 'confirm'}
        title={t.settings.replaceTitle}
        description={
          pending
            ? t.settings.replaceDescription(pending.localWorkouts, pending.fileWorkouts)
            : ''
        }
        confirmLabel={t.settings.replaceConfirm}
        destructive
        onConfirm={() => void runImport('replace')}
        onCancel={() => setPending(null)}
      />
    </Section>
  )
}

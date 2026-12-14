import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../db/db'
import { SEED_EXERCISES, syncSeedExercises } from '../../db/seed'
import { importTestProgram } from '../../test/fixtures'
import {
  deleteWorkout,
  finishWorkout,
  startWorkout,
  toggleSetCompleted,
} from '../workout/workoutActions'
import { listFinishedWorkouts, listWorkoutSets } from '../workout/workoutQueries'
import { exportBackup } from './backup'
import { BackupSection } from './BackupSection'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

/** Simulates the user picking a file in the file picker. */
function chooseFile(content: string) {
  const input = screen.getByLabelText('Importar backup', { selector: 'input' })
  const file = new File([content], 'backup.json', { type: 'application/json' })
  fireEvent.change(input, { target: { files: [file] } })
}

describe('BackupSection', () => {
  it('imports a backup and shows how many records came in', async () => {
    // Generates a backup with the seed and then empties the database ("new device").
    await syncSeedExercises(db)
    const backup = JSON.stringify(await exportBackup(db))
    await db.exercises.clear()

    render(<BackupSection />)
    chooseFile(backup)
    // The file is read first; then the app asks what to do with it.
    fireEvent.click(await screen.findByRole('button', { name: 'Mesclar' }))

    expect(
      await screen.findByText(
        `Backup importado: ${SEED_EXERCISES.length} registros novos, 0 atualizados.`,
      ),
    ).toBeInTheDocument()
    expect(await db.exercises.count()).toBe(SEED_EXERCISES.length)
  })

  it('explains when the file is not a backup', async () => {
    render(<BackupSection />)
    chooseFile('{"qualquer": "coisa"}')

    expect(
      await screen.findByText('Esse arquivo não é um backup do Encore.'),
    ).toBeInTheDocument()
  })
})

describe('undoing a mistake with a backup', () => {
  /** A finished workout, a backup of it, and then the workout deleted by accident. */
  async function deletedAfterBackup() {
    await importTestProgram(db)
    const [routine] = await db.routines.orderBy('order').toArray()
    const workout = await startWorkout(db, routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    const backup = JSON.stringify(await exportBackup(db))
    // The deletion gets a later `updatedAt` than anything in the file.
    await new Promise((resolve) => setTimeout(resolve, 5))
    await deleteWorkout(db, workout.id)
    return { backup, workoutId: workout.id }
  }

  it('merging cannot bring it back (the deletion is newer) and says rows were skipped', async () => {
    const { backup } = await deletedAfterBackup()
    render(<BackupSection />)
    chooseFile(backup)
    fireEvent.click(await screen.findByRole('button', { name: 'Mesclar' }))

    expect(
      await screen.findByText(/ignorados: este aparelho já tinha/),
    ).toBeInTheDocument()
    expect(await listFinishedWorkouts(db)).toEqual([])
  })

  it('"Substituir tudo" asks first, then leaves the device as the file', async () => {
    const { backup, workoutId } = await deletedAfterBackup()
    render(<BackupSection />)
    chooseFile(backup)
    fireEvent.click(await screen.findByRole('button', { name: 'Substituir tudo' }))

    // Nothing is written before the confirmation, which says what is at stake.
    expect(
      await screen.findByText(/Este aparelho tem 0 treinos; o arquivo tem 1\./),
    ).toBeInTheDocument()
    expect(await listFinishedWorkouts(db)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Substituir' }))

    expect(
      await screen.findByText('Backup restaurado: este aparelho agora tem 1 treino.'),
    ).toBeInTheDocument()
    expect((await listFinishedWorkouts(db)).map((workout) => workout.id)).toEqual([
      workoutId,
    ])
    expect(await listWorkoutSets(db, workoutId)).toHaveLength(1)
  })

  it('cancelling the confirmation changes nothing', async () => {
    const { backup } = await deletedAfterBackup()
    render(<BackupSection />)
    chooseFile(backup)
    fireEvent.click(await screen.findByRole('button', { name: 'Substituir tudo' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Substituir' })).toBeNull(),
    )
    expect(await listFinishedWorkouts(db)).toEqual([])
  })
})

describe('export and "last backup"', () => {
  /** Fakes the phone's share sheet; `share` decides what the user did. */
  function fakeShareSheet(share: () => Promise<void>) {
    Object.defineProperty(navigator, 'canShare', {
      value: () => true,
      configurable: true,
    })
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  }

  afterEach(() => {
    // Removes the fake functions: jsdom has neither of them.
    Reflect.deleteProperty(navigator, 'canShare')
    Reflect.deleteProperty(navigator, 'share')
  })

  it('sharing the file records the backup date', async () => {
    fakeShareSheet(() => Promise.resolve())
    render(<BackupSection />)
    expect(await screen.findByText('Último backup: nunca')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }))

    expect(await screen.findByText('Backup exportado.')).toBeInTheDocument()
    expect(await screen.findByText('Último backup: hoje')).toBeInTheDocument()
  })

  it('closing the share sheet without choosing anything does not count as a backup', async () => {
    fakeShareSheet(() => Promise.reject(new DOMException('cancelou', 'AbortError')))
    render(<BackupSection />)

    fireEvent.click(await screen.findByRole('button', { name: 'Exportar backup' }))

    // Waits for the button to work again (the export finished).
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Exportar backup' })).toBeEnabled(),
    )
    expect(screen.queryByText('Backup exportado.')).not.toBeInTheDocument()
    expect(screen.getByText('Último backup: nunca')).toBeInTheDocument()
    expect((await db.settings.toArray())[0]?.lastBackupAt ?? null).toBeNull()
  })
})

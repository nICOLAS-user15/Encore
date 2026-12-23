import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { createRecord } from '../../db/repository'
import { syncSeedExercises } from '../../db/seed'
import { updateRoutineExercise } from '../routines/routineActions'
import {
  finishWorkout,
  setExerciseNote,
  startWorkout,
  toggleSetCompleted,
  updateSet,
} from './workoutActions'
import { listWorkoutSets } from './workoutQueries'
import { importTestProgram } from '../../test/fixtures'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { updateSettings } from '../settings/settingsRepository'
import { setScheduleDay } from '../splits/splitActions'
import { BottomDockProvider } from '../../ui/BottomDock'
import { ToastProvider } from '../../ui/Toast'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(async () => {
  // The screens use the app's "real" database (in memory in the tests):
  // we clear everything so each test starts from scratch.
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  await syncSeedExercises(db)
})

describe('Workout tab', () => {
  it('lists the routines and highlights the next one in the sequence', async () => {
    await importTestProgram(db)
    renderAt('/treino')

    // The next one is the card on top, with its exercises; the others are the list below.
    const upperA = await screen.findByRole('region', { name: 'Upper A' })
    expect(upperA).toHaveTextContent('próximo da sequência')
    expect(await within(upperA).findByText('Supino reto com barra')).toBeInTheDocument()
    expect(within(upperA).getByRole('button', { name: 'Iniciar Upper A' })).toBeVisible()
    expect(screen.getByRole('button', { name: /Lower B/ })).not.toHaveTextContent(
      'próximo',
    )
  })

  it('shows the Wellhub shortcut only when it is turned on in Settings', async () => {
    await importTestProgram(db)
    const { unmount } = render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/treino'] })}
      />,
    )
    await screen.findByRole('region', { name: 'Upper A' })
    expect(
      screen.queryByRole('link', { name: /Check-in no Wellhub/ }),
    ).not.toBeInTheDocument()
    unmount()

    await updateSettings(db, { wellhubShortcut: true })
    renderAt('/treino')

    // Not a phone here: the site, in a new tab.
    const link = await screen.findByRole('link', { name: /Check-in no Wellhub/ })
    expect(link).toHaveAttribute('href', 'https://wellhub.com/')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('starts Upper A with the planned sets and the reference', async () => {
    await importTestProgram(db)
    renderAt('/treino')

    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Upper A' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Cardio 15 min no final.')).toBeInTheDocument()
    expect(await screen.findByText('Referência: 25 kg × 8')).toBeInTheDocument()
    // 3+3+2+2+2+2+2 sets, each with its own complete button.
    expect(screen.getAllByRole('button', { name: /^Concluir série/ })).toHaveLength(16)
  })

  it('completing a set starts the rest timer', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const [firstCheck] = await screen.findAllByRole('button', { name: /^Concluir série/ })
    // A pending set is an empty box: the ✓ is drawn only once it is done.
    expect(firstCheck.querySelector('svg')).toBeNull()
    fireEvent.click(firstCheck)

    const timer = await screen.findByRole('timer', { name: 'Descanso' })
    expect(within(timer).getByText('1:30')).toBeInTheDocument()
    const done = await screen.findByRole('button', { name: /^Desfazer série 1 de / })
    expect(done).toHaveAttribute('aria-pressed', 'true')
    expect(done.querySelector('svg')).not.toBeNull()
  })

  it('highlights the next set and the highlight moves on completing', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const [firstCheck] = await screen.findAllByRole('button', {
      name: /^Concluir série 1 de /,
    })
    // Only one set in the whole workout is "the next".
    const current = () => document.querySelectorAll('[aria-current="step"]')
    expect(current()).toHaveLength(1)
    expect(firstCheck.closest('li')).toHaveAttribute('aria-current', 'step')

    fireEvent.click(firstCheck)

    const [secondCheck] = await screen.findAllByRole('button', {
      name: /^Concluir série 2 de /,
    })
    await waitFor(() =>
      expect(secondCheck.closest('li')).toHaveAttribute('aria-current', 'step'),
    )
    expect(current()).toHaveLength(1)
  })

  it('free workout: adds an exercise via search', async () => {
    renderAt('/treino')

    fireEvent.click(await screen.findByRole('button', { name: 'Treino livre' }))
    expect(await screen.findByText('Treino vazio')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar exercício' }))
    const picker = await screen.findByRole('dialog', { name: 'Adicionar exercício' })
    // findBy (not getBy): the exercise list loads from the database asynchronously.
    fireEvent.change(await within(picker).findByRole('searchbox'), {
      target: { value: 'supino reto' },
    })
    fireEvent.click(
      await within(picker).findByRole('button', { name: /Supino reto com barra/ }),
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Supino reto com barra' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Concluir série/ })).toHaveLength(1)
  })
})

describe('the next workout on the Workout tab', () => {
  it('shows the best set of the last time of each exercise', async () => {
    await importTestProgram(db)
    const upperA = (await listRoutinesWithExercises(db)).find(
      (entry) => entry.routine.name === 'Upper A',
    )!
    const workout = await startWorkout(db, upperA.routine.id)
    const bench = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === upperA.items[0].exerciseId,
    )
    // The heavier set is the best one, even with fewer reps and done first.
    await updateSet(db, bench[0].id, { weightKg: 80, reps: 5 })
    await updateSet(db, bench[1].id, { weightKg: 70, reps: 9 })
    await toggleSetCompleted(db, bench[0].id)
    await toggleSetCompleted(db, bench[1].id)
    await finishWorkout(db, workout.id)
    // The only routine left: otherwise the sequence would move on to the next one.
    await db.routines.toCollection().modify((routine) => {
      if (routine.id !== upperA.routine.id) {
        routine.deletedAt = 1
      }
    })
    renderAt('/treino')

    const card = await screen.findByRole('region', { name: 'Upper A' })
    expect(await within(card).findByText('Última: 80 kg × 5')).toBeInTheDocument()
    expect(card).toHaveTextContent('última vez')
  })
})

describe('timer on screen', () => {
  it('the user starts the timer and finishes the workout from the card, with confirmation', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const timer = await screen.findByRole('region', { name: 'Cronômetro' })
    expect(within(timer).getByText('Não iniciado')).toBeInTheDocument()

    fireEvent.click(within(timer).getByRole('button', { name: 'Iniciar cronômetro' }))
    expect(await within(timer).findByText('Em andamento')).toBeInTheDocument()

    // Parar and Descansar are gone: only "Finalizar treino" remains (and there is no other on screen).
    expect(within(timer).queryByRole('button', { name: 'Parar' })).not.toBeInTheDocument()
    expect(
      within(timer).queryByRole('button', { name: 'Descansar' }),
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Finalizar treino' })).toHaveLength(1)

    // Pausar freezes the clock; Retomar makes it run again.
    fireEvent.click(within(timer).getByRole('button', { name: 'Pausar' }))
    expect(await within(timer).findByText('Pausado')).toBeInTheDocument()
    fireEvent.click(within(timer).getByRole('button', { name: 'Retomar' }))
    expect(await within(timer).findByText('Em andamento')).toBeInTheDocument()

    // Tapping opens the confirmation; "Cancelar" keeps the workout open.
    fireEvent.click(within(timer).getByRole('button', { name: 'Finalizar treino' }))
    const dialog = await screen.findByRole('dialog', { name: 'Finalizar treino?' })
    expect(dialog).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(within(timer).getByText('Em andamento')).toBeInTheDocument()
  })
})

describe('timer that starts on its own', () => {
  it('completing the first set without tapping "Iniciar" starts the timer', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    const timer = await screen.findByRole('region', { name: 'Cronômetro' })

    const [firstCheck] = await screen.findAllByRole('button', { name: /^Concluir série/ })
    fireEvent.click(firstCheck)

    expect(await within(timer).findByText('Em andamento')).toBeInTheDocument()
    // "Finalizar treino" moves into the timer card: still only one on screen.
    expect(screen.getAllByRole('button', { name: 'Finalizar treino' })).toHaveLength(1)
  })
})

describe('finish confirmation', () => {
  /** Opens "Finalizar treino?" and returns the dialog. */
  async function openFinishDialog() {
    fireEvent.click(await screen.findByRole('button', { name: 'Finalizar treino' }))
    return screen.findByRole('dialog', { name: 'Finalizar treino?' })
  }

  it('says how many unmarked sets finishing discards', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    const [firstCheck] = await screen.findAllByRole('button', { name: /^Concluir série/ })
    fireEvent.click(firstCheck)
    await screen.findByRole('button', { name: /^Desfazer série 1 de / })

    const dialog = await openFinishDialog()

    // Upper A has 16 planned sets: 1 completed, 15 left without ✓.
    expect(
      within(dialog).getByText(
        '1 série concluída. 15 séries não marcadas serão descartadas.',
      ),
    ).toBeInTheDocument()
  })

  it('with every set completed, does not mention discarding', async () => {
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: 'Treino livre' }))
    fireEvent.click(await screen.findByRole('button', { name: '+ Adicionar exercício' }))
    const picker = await screen.findByRole('dialog', { name: 'Adicionar exercício' })
    fireEvent.change(await within(picker).findByRole('searchbox'), {
      target: { value: 'supino reto' },
    })
    fireEvent.click(
      await within(picker).findByRole('button', { name: /Supino reto com barra/ }),
    )
    // A new exercise with no history starts at 0 × 0: ✓ opens the editor instead of
    // logging an empty set.
    fireEvent.click(await screen.findByRole('button', { name: /^Concluir série 1 de / }))
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Repetições' }), {
      target: { value: '8' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Concluir série' }))
    await screen.findByRole('button', { name: /^Desfazer série 1 de / })

    const dialog = await openFinishDialog()

    expect(within(dialog).getByText('1 série concluída.')).toBeInTheDocument()
  })
})

describe('backup reminder on the Workout tab', () => {
  /** An already finished workout: now there is something to lose. */
  async function addFinishedWorkout() {
    const now = Date.now()
    await createRecord(db.workouts, {
      routineId: null,
      startedAt: now - 3_600_000,
      endedAt: now,
      timerStartedAt: null,
      timerStoppedAt: null,
      notes: '',
    })
  }

  it('with workouts and no backup, reminds and goes to the backup in Settings', async () => {
    await importTestProgram(db)
    await addFinishedWorkout()
    const router = renderAt('/treino')

    expect(await screen.findByText(/Você ainda não fez backup/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Fazer backup' }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/configuracoes/backup'),
    )
  })

  it('with a recent backup, does not bother', async () => {
    await importTestProgram(db)
    await addFinishedWorkout()
    await updateSettings(db, { lastBackupAt: Date.now() })
    renderAt('/treino')

    await screen.findByRole('button', { name: /Upper A/ })
    expect(screen.queryByRole('link', { name: 'Fazer backup' })).not.toBeInTheDocument()
  })
})

describe('exercise history mid-workout', () => {
  it("tapping an exercise's name shows its last sessions, with RIR and note", async () => {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    const previous = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, previous.id)
    await updateSet(db, first.id, { weightKg: 30, reps: 8, rir: 1 })
    await toggleSetCompleted(db, first.id)
    await setExerciseNote(db, previous.id, first.exerciseId, 'pegada fechada')
    await finishWorkout(db, previous.id)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Supino reto com barra' }))

    const sheet = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    const list = await within(sheet).findByRole('list', { name: 'Últimas sessões' })
    expect(list).toHaveTextContent('30 kg × 8 · RIR 1')
    expect(list).toHaveTextContent('pegada fechada')
    expect(within(sheet).getByRole('link', { name: /Ver evolução/ })).toHaveAttribute(
      'href',
      `/exercicios/${first.exerciseId}`,
    )
  })
})

describe('swapping an exercise', () => {
  it('"Trocar exercício" opens the same muscle group and replaces the exercise in place', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mais opções: Supino reto com barra' }),
    )
    const menu = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    fireEvent.click(within(menu).getByRole('button', { name: 'Trocar exercício' }))

    const picker = await screen.findByRole('dialog', {
      name: 'Trocar Supino reto com barra',
    })
    expect(await within(picker).findByRole('button', { name: 'Peito' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(
      await within(picker).findByRole('button', {
        name: /Supino inclinado com halteres/,
      }),
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Supino inclinado com halteres',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Supino reto com barra' }),
    ).not.toBeInTheDocument()
  }, 15_000)
})

describe('double taps', () => {
  it('a double tap on a routine opens the workout once: "Voltar" goes to the list', async () => {
    await importTestProgram(db)
    const router = renderAt('/treino')

    const upperA = await screen.findByRole('button', { name: /Upper A/ })
    fireEvent.click(upperA)
    fireEvent.click(upperA)
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/treino\/.+/))
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/treino'))
  })

  it('a double tap on an exercise in the picker adds it once', async () => {
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: 'Treino livre' }))
    fireEvent.click(await screen.findByRole('button', { name: '+ Adicionar exercício' }))

    const picker = await screen.findByRole('dialog', { name: /exercício/i })
    const [first] = await within(picker).findAllByRole('button', { name: /Supino/ })
    fireEvent.click(first)
    fireEvent.click(first)

    await waitFor(async () => expect(await db.setEntries.count()).toBe(1))
    // Give a late second write the time to land, then check again.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(await db.setEntries.count()).toBe(1)
  })
})

describe('exercise ⋯ menu', () => {
  it('"Remover exercício" asks for confirmation and removes the exercise from the workout', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mais opções: Supino reto com barra' }),
    )
    const menu = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    fireEvent.click(within(menu).getByRole('button', { name: 'Remover exercício' }))

    const confirm = await screen.findByRole('dialog', { name: 'Remover exercício?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remover' }))

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { level: 2, name: 'Supino reto com barra' }),
      ).not.toBeInTheDocument(),
    )
    // The other exercises remain.
    expect(
      screen.getByRole('heading', { level: 2, name: 'Puxada frontal' }),
    ).toBeInTheDocument()
  })
})

describe('sets: undo and double taps', () => {
  async function openUpperA() {
    await importTestProgram(db)
    // With the dock and the toasts (App.tsx provides them in the real app): "Desfazer" lives there.
    const router = createMemoryRouter(routes, { initialEntries: ['/treino'] })
    render(
      <BottomDockProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </BottomDockProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    return screen.findAllByRole('button', { name: /^Concluir série/ })
  }

  it('deleting a set offers "Desfazer", which brings it back', async () => {
    const before = (await openUpperA()).length

    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Editar série 1/ }))[0],
    )
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    fireEvent.click(within(editor).getByRole('button', { name: 'Excluir série' }))

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^Concluir série/ })).toHaveLength(
        before - 1,
      ),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer' }))
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^Concluir série/ })).toHaveLength(
        before,
      ),
    )
  })

  it('a double tap on ✓ leaves the set completed', async () => {
    const [firstCheck] = await openUpperA()
    // Freezes the clock (only `Date`; timers stay real so findBy still waits): the three taps
    // are 0 ms apart however slow the machine is. With the real clock, a busy test run could
    // take more than the 800 ms window between the taps, and the third one would count.
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      fireEvent.click(firstCheck)
      fireEvent.click(firstCheck)
      const undo = (
        await screen.findAllByRole('button', { name: /^Desfazer série 1 de / })
      )[0]
      // A tap right after completing is still the same double tap: ignored.
      fireEvent.click(undo)

      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(
        (await screen.findAllByRole('button', { name: /^Desfazer série 1 de / }))[0],
      ).toBeInTheDocument()
      const completed = await db.setEntries
        .filter((set) => set.completedAt !== null)
        .count()
      expect(completed).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('rest per exercise', () => {
  /** Starts Upper A, completes the 1st bench press set and returns the rest bar. */
  async function completeFirstBenchSet() {
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    const [firstCheck] = await screen.findAllByRole('button', {
      name: /^Concluir série 1 de /,
    })
    fireEvent.click(firstCheck)
    return screen.findByRole('timer', { name: 'Descanso' })
  }

  it('uses the rest defined in the routine for that exercise', async () => {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    await updateRoutineExercise(db, upperA.items[0].id, { restSeconds: 180 })

    const timer = await completeFirstBenchSet()

    expect(within(timer).getByText('3:00')).toBeInTheDocument()
  })

  it('item saved before the field existed uses the Settings default', async () => {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    // Simulates the old record: without the restSeconds property.
    await db.routineExercises.update(upperA.items[0].id, { restSeconds: undefined })

    const timer = await completeFirstBenchSet()

    expect(within(timer).getByText('1:30')).toBeInTheDocument()
  })
})

describe('last time, set by set', () => {
  it('shows under each set what was done in the same set last time', async () => {
    await importTestProgram(db)
    // Last Upper A: only the 1st bench press set, done with 9 reps.
    const [upperA] = await listRoutinesWithExercises(db)
    const previous = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, previous.id)
    await updateSet(db, first.id, { reps: 9 })
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, previous.id)

    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const [benchSet1] = await screen.findAllByRole('button', {
      name: /^Editar série 1: Supino reto com barra/,
    })
    // findBy* finds the row first; last time arrives from the database a moment later.
    await waitFor(() => expect(benchSet1).toHaveTextContent('Última: 25 kg × 9'))
    // Set 2 had no counterpart last time: nothing under it.
    const [benchSet2] = screen.getAllByRole('button', {
      name: /^Editar série 2: Supino reto com barra/,
    })
    expect(benchSet2).not.toHaveTextContent('Última')
  })
})

describe('plateau', () => {
  /** Four Upper A workouts where the bench press stayed at 25 kg × 8. */
  async function stallBench() {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    for (let index = 0; index < 4; index++) {
      const workout = await startWorkout(db, upperA.routine.id)
      const [first] = await listWorkoutSets(db, workout.id)
      await toggleSetCompleted(db, first.id)
      await finishWorkout(db, workout.id)
    }
  }

  it('suggests a deload in place of the progression, and "Aplicar" sets it', async () => {
    await stallBench()
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    expect(
      await screen.findByText(/3 treinos sem superar o seu melhor/),
    ).toBeInTheDocument()
    expect(screen.getByText('Deload · -10%')).toBeInTheDocument()
    expect(screen.getByText('22,5 kg × 8')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Aplicar sugestão em Supino reto com barra' }),
    )

    const [benchSet2] = await screen.findAllByRole('button', {
      name: /^Editar série 2: Supino reto com barra, 22,5 kg × 8/,
    })
    expect(benchSet2).toBeInTheDocument()
  })

  it('"Ignorar" hides the notice and brings the regular suggestion back', async () => {
    await stallBench()
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ignorar platô em Supino reto com barra',
      }),
    )

    await waitFor(() =>
      expect(screen.queryByText(/3 treinos sem superar/)).not.toBeInTheDocument(),
    )
    expect(screen.queryByText('Deload · -10%')).not.toBeInTheDocument()
  })
})

describe('rest bar: what comes next', () => {
  it('shows the next set with its load and plates, and no rest follows a warm-up', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    // A warm-up set: completing it starts no rest.
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mais opções: Supino reto com barra' }),
    )
    const menu = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    fireEvent.click(within(menu).getByRole('button', { name: '+ Aquecimento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar aquecimento' }))
    fireEvent.click(
      await screen.findByRole('button', { name: /^Concluir série Aquec. de Supino/ }),
    )
    await screen.findByRole('button', { name: /^Desfazer série Aquec. de Supino/ })
    expect(screen.queryByRole('timer', { name: 'Descanso' })).not.toBeInTheDocument()

    // The first working set: the rest bar says what to load next (barbell: plates too).
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Concluir série 1 de Supino/ }))[0],
    )
    expect(
      await screen.findByRole('button', {
        name: /^Próxima: Supino reto com barra · série 2 de 3 · 25 kg × 8 · por lado 2,5/,
      }),
    ).toBeInTheDocument()
  }, 15_000)
})

describe('reps in reserve', () => {
  it('the rest bar asks how many reps were left for the set just completed', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Concluir série 1 de / }))[0],
    )

    const question = await screen.findByRole('group', { name: 'Quantas reps sobraram?' })
    fireEvent.click(within(question).getByRole('button', { name: 'RIR 1' }))

    // The set shows it (and its accessible name says it), straight from the database.
    expect(
      await screen.findByRole('button', {
        name: /^Editar série 1: Supino reto com barra, 25 kg × 8, RIR 1/,
      }),
    ).toBeInTheDocument()
    expect(within(question).getByRole('button', { name: 'RIR 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // Tapping it again clears it: logging is optional.
    fireEvent.click(within(question).getByRole('button', { name: 'RIR 1' }))
    await waitFor(() =>
      expect(within(question).getByRole('button', { name: 'RIR 1' })).toHaveAttribute(
        'aria-pressed',
        'false',
      ),
    )
  })

  it('the set editor also logs it', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const [benchSet1] = await screen.findAllByRole('button', {
      name: /^Editar série 1: Supino reto com barra/,
    })
    fireEvent.click(benchSet1)
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    fireEvent.click(within(editor).getByRole('button', { name: 'RIR 3+' }))
    fireEvent.click(within(editor).getByRole('button', { name: 'Concluir série' }))

    expect(
      await screen.findByRole('button', { name: /^Editar série 1: .*, RIR 3+/ }),
    ).toBeInTheDocument()
  })
})

describe('plate calculator', () => {
  it('the set editor of a barbell exercise shows the plates per side', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    // Bench press (barbell), reference 25 kg: 20 kg bar + 2.5 a side.
    const [benchSet1] = await screen.findAllByRole('button', {
      name: /^Editar série 1: Supino reto com barra/,
    })
    fireEvent.click(benchSet1)
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    expect(within(editor).getByText('Por lado: 2,5')).toBeInTheDocument()

    // It follows the load as it changes.
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Carga' }), {
      target: { value: '70' },
    })
    expect(within(editor).getByText('Por lado: 25')).toBeInTheDocument()
  })

  it('a machine exercise shows no plates', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    const [pulldownSet1] = await screen.findAllByRole('button', {
      name: /^Editar série 1: Puxada frontal/,
    })
    fireEvent.click(pulldownSet1)
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    expect(within(editor).queryByText(/Por lado/)).not.toBeInTheDocument()
  })
})

describe('exercise notes', () => {
  it('shows the note left last time on the exercise', async () => {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    const previous = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, previous.id)
    await toggleSetCompleted(db, first.id)
    await setExerciseNote(db, previous.id, first.exerciseId, 'ombro incomodou')
    await finishWorkout(db, previous.id)

    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    expect(await screen.findByText('Nota anterior: ombro incomodou')).toBeInTheDocument()
  })

  it('writes the day note from the ⋯ menu and edits it by tapping it', async () => {
    await importTestProgram(db)
    renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mais opções: Supino reto com barra' }),
    )
    const menu = await screen.findByRole('dialog', { name: 'Supino reto com barra' })
    fireEvent.click(within(menu).getByRole('button', { name: 'Anotar' }))

    const editor = await screen.findByRole('dialog', {
      name: 'Nota · Supino reto com barra',
    })
    fireEvent.change(within(editor).getByLabelText('Nota do dia'), {
      target: { value: 'pegada fechada' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar nota' }))

    const note = await screen.findByRole('button', {
      name: 'Editar nota de Supino reto com barra: pegada fechada',
    })
    fireEvent.click(note)
    const reopened = await screen.findByRole('dialog', {
      name: 'Nota · Supino reto com barra',
    })
    expect(within(reopened).getByLabelText('Nota do dia')).toHaveValue('pegada fechada')
  })
})

describe('weekly goal on the Workout tab', () => {
  it('shows how many workouts this week against the goal, and the goal comes from Settings', async () => {
    await importTestProgram(db)
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    await updateSettings(db, { weeklyGoal: 5 })

    renderAt('/treino')

    const goal = await screen.findByRole('region', { name: 'Meta da semana' })
    expect(await within(goal).findByText('1 de 5 treinos')).toBeInTheDocument()
  })

  it('without a chosen goal, it is one workout per routine of the split', async () => {
    await importTestProgram(db) // 4 routines: Upper A/B, Lower A/B

    renderAt('/treino')

    const goal = await screen.findByRole('region', { name: 'Meta da semana' })
    expect(await within(goal).findByText('0 de 4 treinos')).toBeInTheDocument()
  })
})

describe('weekly plan on the Workout tab', () => {
  // Wednesday, November 25, 2026, 18:00.
  const WEDNESDAY = new Date(2026, 10, 25, 18, 0).getTime()

  /** Saves a plan for the test program's split: weekday (0 = Monday) → routine name. */
  async function planWeek(days: Record<number, string>) {
    await importTestProgram(db)
    const routines = await listRoutinesWithExercises(db)
    const idOf = (name: string) =>
      routines.find((entry) => entry.routine.name === name)!.routine.id
    const split = (await db.splits.toArray())[0]
    for (const [weekday, name] of Object.entries(days)) {
      await setScheduleDay(db, split.id, Number(weekday), idOf(name))
    }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(WEDNESDAY)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("highlights today's routine, offers the skipped one and sets the goal to the planned days", async () => {
    await planWeek({ 0: 'Upper A', 1: 'Lower A', 2: 'Upper B' })
    renderAt('/treino')

    expect(await screen.findByRole('region', { name: 'Upper B' })).toHaveTextContent(
      'treino de hoje',
    )
    expect(screen.getByRole('button', { name: /Upper A/ })).not.toHaveTextContent(
      'próximo da sequência',
    )
    // Tuesday's Lower A was skipped (Monday's too, but only the last one is offered).
    expect(screen.getByText('Você pulou o Lower A de terça.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Repor Lower A' })).toBeInTheDocument()
    expect(await screen.findByText(/0 de 3 treinos/)).toBeInTheDocument()
  })

  it("once today's workout is finished it says so and points to the next planned day", async () => {
    await planWeek({ 0: 'Upper A', 1: 'Lower A', 2: 'Upper B', 3: 'Lower B' })
    const [upperB] = (await listRoutinesWithExercises(db)).filter(
      (entry) => entry.routine.name === 'Upper B',
    )
    const done = await startWorkout(db, upperB.routine.id)
    const [first] = await listWorkoutSets(db, done.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, done.id)
    renderAt('/treino')

    expect(await screen.findByRole('button', { name: /^Upper B/ })).toHaveTextContent(
      'feito hoje',
    )
    expect(screen.getByRole('region', { name: 'Lower B' })).toHaveTextContent(
      'próximo: quinta',
    )
  })

  it('a rest day says so and highlights no routine', async () => {
    await planWeek({ 0: 'Upper A', 3: 'Lower A' })
    renderAt('/treino')

    expect(await screen.findByText(/Hoje é dia de descanso/)).toBeInTheDocument()
    // (Monday's Upper A was skipped: "Repor Upper A" also shows, hence the ^.)
    expect(screen.getByRole('button', { name: /^Upper A/ })).not.toHaveTextContent(
      'treino de hoje',
    )
  })
})

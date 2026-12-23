import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes'
import { db } from '../../db/db'
import { createRecord } from '../../db/repository'
import { localDay } from '../../lib/calendar'
import { importTestProgram } from '../../test/fixtures'
import { BottomDockProvider } from '../../ui/BottomDock'
import { ToastProvider } from '../../ui/Toast'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { getSettings, updateSettings } from '../settings/settingsRepository'
import { setScheduleDay } from '../splits/splitActions'
import {
  finishWorkout,
  startWorkout,
  toggleSetCompleted,
  updateSet,
} from '../workout/workoutActions'
import { listWorkoutSets } from '../workout/workoutQueries'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  localStorage.clear()
  await importTestProgram(db)
})

describe('from workout to history', () => {
  it('finishes a workout, shows the detail and the list, and allows deleting', async () => {
    const router = renderAt('/treino')

    // Starts Upper A and completes the first 2 sets (Bench Press, 25 kg × 8).
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    // Each exercise has its own "set 1": [0] is the first exercise's (Bench Press).
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Concluir série 1 de / }))[0],
    )
    await screen.findByRole('button', { name: /^Desfazer série 1 de / })
    fireEvent.click(screen.getAllByRole('button', { name: /^Concluir série 2 de / })[0])
    await screen.findByRole('button', { name: /^Desfazer série 2 de / })

    // Finish (with confirmation).
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar treino' }))
    const dialog = await screen.findByRole('dialog', { name: 'Finalizar treino?' })
    expect(dialog).toHaveTextContent('2 séries concluídas')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finalizar' }))

    // Goes to the detail. (We wait for the URL, not for a "Voltar" button: the confirmation
    // sheet also has a "Voltar" arrow while it closes.)
    // Only the completed sets stayed.
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/historico\/.+/),
    )
    expect(await screen.findByRole('button', { name: 'Voltar' })).toBeInTheDocument()
    // The content comes from the database: findBy waits for it to appear.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Upper A' }),
    ).toBeInTheDocument()
    expect(await screen.findAllByText('25 kg × 8')).toHaveLength(2)
    expect(screen.getByText('400 kg')).toBeInTheDocument() // 25 × 8 × 2

    // The history list (via the bottom tab) shows the workout.
    fireEvent.click(screen.getByRole('link', { name: 'Histórico' }))
    const item = await screen.findByRole('link', { name: /Upper A/ })
    expect(item).toHaveTextContent('400 kg')

    // "Voltar" on the detail goes back to the list.
    fireEvent.click(item)
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('link', { name: /Upper A/ })).toBeInTheDocument()

    // Delete: goes back to the list, now empty.
    fireEvent.click(screen.getByRole('link', { name: /Upper A/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir treino' }))
    const confirm = await screen.findByRole('dialog', { name: 'Excluir treino?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Excluir' }))
    expect(await screen.findByText('Nada por aqui ainda')).toBeInTheDocument()
  })

  it('a day of the calendar opens its workout, or asks which one when there are two', async () => {
    const [upperA, lowerA] = await listRoutinesWithExercises(db)
    for (const routine of [upperA, lowerA]) {
      const workout = await startWorkout(db, routine.routine.id)
      const [first] = await listWorkoutSets(db, workout.id)
      await toggleSetCompleted(db, first.id)
      await finishWorkout(db, workout.id)
    }
    const router = renderAt('/historico')

    fireEvent.click(await screen.findByRole('button', { name: /: treinou$/ }))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getAllByRole('link')).toHaveLength(2)
    // Routine names load from the database.
    fireEvent.click(await within(sheet).findByRole('link', { name: /Lower A/ }))

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/historico\/[\w-]+$/),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lower A' }),
    ).toBeInTheDocument()
  })

  it('a day ahead shows its planned workout, ready for Google Calendar', async () => {
    const [upperA, lowerA] = await listRoutinesWithExercises(db)
    // The calendar only shows with a history.
    const workout = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    // Lower A every day but Sunday, so the 15th of next month is planned or a rest day.
    for (let weekday = 0; weekday < 6; weekday++) {
      await setScheduleDay(db, lowerA.routine.splitId, weekday, lowerA.routine.id)
    }
    renderAt('/historico')

    // Next month: every day is still ahead, whatever today is.
    fireEvent.click(await screen.findByRole('button', { name: 'Próximo mês' }))
    const days = await screen.findAllByRole('button', { name: /: treino planejado$/ })
    fireEvent.click(days[0])

    const sheet = await screen.findByRole('dialog')
    expect(await within(sheet).findByText('Treino previsto')).toBeInTheDocument()
    expect(within(sheet).getByRole('heading', { name: 'Lower A' })).toBeInTheDocument()
    const link = within(sheet).getByRole('link', { name: /^Adicionar ao Google Agenda/ })
    const params = new URL(link.getAttribute('href') ?? '').searchParams
    expect(params.get('text')).toBe('Lower A')
    expect(params.get('dates')).toMatch(/^\d{8}T180000\/\d{8}T190000$/)
    expect(link).toHaveAttribute('target', '_blank')
    // The other routines of the split can take the day too.
    const other = within(sheet).getByRole('link', { name: /^Upper A/ })
    expect(new URL(other.getAttribute('href') ?? '').searchParams.get('text')).toBe(
      'Upper A',
    )

    // A rest day says so and offers every routine.
    fireEvent.click(within(sheet).getByRole('button', { name: 'Voltar' }))
    const free = await screen.findAllByRole('button', { name: /: marcar treino$/ })
    fireEvent.click(free[0])
    const rest = await screen.findByRole('dialog')
    expect(
      await within(rest).findByText('Dia de descanso na sua agenda da semana.'),
    ).toBeInTheDocument()
    expect(within(rest).getByRole('link', { name: /^Lower A/ })).toBeInTheDocument()
  })

  it('a day with one workout opens it directly', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    const router = renderAt('/historico')

    fireEvent.click(await screen.findByRole('button', { name: /: treinou$/ }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/historico/${workout.id}`),
    )
  })

  it('a nonexistent id shows "Treino não encontrado"', async () => {
    renderAt('/historico/nao-existe')

    expect(await screen.findByText('Treino não encontrado')).toBeInTheDocument()
  })
})

describe('logging a past workout', () => {
  it("logs yesterday's Upper A, finished, and opens it to fix the numbers", async () => {
    const router = renderAt('/historico')

    fireEvent.click(
      await screen.findByRole('button', { name: 'Registrar treino passado' }),
    )
    const sheet = await screen.findByRole('dialog', { name: 'Treino passado' })
    // Today, ending after midnight: it would end in the future, so it cannot be saved.
    fireEvent.change(within(sheet).getByLabelText('Dia'), {
      target: { value: localDay(new Date()) },
    })
    fireEvent.change(within(sheet).getByLabelText('Início'), {
      target: { value: '23:59' },
    })
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(/no futuro/)
    expect(within(sheet).getByRole('button', { name: 'Registrar' })).toBeDisabled()

    // Yesterday afternoon is fine.
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    fireEvent.change(within(sheet).getByLabelText('Dia'), {
      target: { value: localDay(yesterday) },
    })
    fireEvent.change(within(sheet).getByLabelText('Início'), {
      target: { value: '17:30' },
    })
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Upper A' }))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/historico\/[\w-]+$/),
    )
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Supino reto com barra' }),
    ).toBeInTheDocument()
    const [workout] = await db.workouts.toArray()
    expect(workout.startedAt).toBe(new Date(`${localDay(yesterday)}T17:30`).getTime())
    expect(workout.endedAt).toBe(workout.startedAt + 60 * 60_000)
  })
})

describe('comparison with the previous time', () => {
  /** Upper A workout completing the first `count` sets (25 kg × 8 on the bench press). */
  async function finishUpperA(count: number) {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const sets = await listWorkoutSets(db, workout.id)
    for (const set of sets.slice(0, count)) {
      await toggleSetCompleted(db, set.id)
    }
    await finishWorkout(db, workout.id)
    return workout
  }

  it('shows volume, sets and duration relative to the previous Upper A', async () => {
    const first = await finishUpperA(2) // 2 sets: 400 kg
    // Guarantee the order in time (both workouts may land in the same millisecond).
    await db.workouts.update(first.id, { startedAt: first.startedAt - 86_400_000 })
    const second = await finishUpperA(3) // 3 sets: 600 kg

    renderAt(`/historico/${second.id}`)

    const label = await screen.findByText(/^Comparado ao Upper A de/)
    const card = label.parentElement as HTMLElement
    expect(within(card).getByText('+200 kg')).toBeInTheDocument()
    expect(within(card).getByText('+1')).toBeInTheDocument()
  })

  it('the first time of the routine there is no comparison', async () => {
    const only = await finishUpperA(2)

    renderAt(`/historico/${only.id}`)

    await screen.findByRole('heading', { level: 1, name: 'Upper A' })
    expect(screen.queryByText(/^Comparado ao/)).not.toBeInTheDocument()
  })
})

describe('correcting a finished workout', () => {
  /** Upper A with the first `count` bench press sets completed (25 kg × 8), finished. */
  async function finishBench(count: number) {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const sets = await listWorkoutSets(db, workout.id)
    for (const set of sets.slice(0, count)) {
      await toggleSetCompleted(db, set.id)
    }
    await finishWorkout(db, workout.id)
    return workout
  }

  /** Detail screen with the dock and the toasts ("Desfazer" lives there). */
  function renderDetail(workoutId: string) {
    const router = createMemoryRouter(routes, {
      initialEntries: [`/historico/${workoutId}`],
    })
    render(
      <BottomDockProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </BottomDockProvider>,
    )
  }

  it('tapping a set opens the editor and saving changes the value', async () => {
    renderDetail((await finishBench(2)).id)

    fireEvent.click(await screen.findByRole('button', { name: /^Editar série 1:/ }))
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })
    // A finished set has nothing to complete: only save and delete.
    expect(
      within(editor).queryByRole('button', { name: 'Concluir série' }),
    ).not.toBeInTheDocument()
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Carga' }), {
      target: { value: '30' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('30 kg × 8')).toBeInTheDocument()
    expect(screen.getByText('440 kg')).toBeInTheDocument() // 30 × 8 + 25 × 8
  })

  it('an exercise left out can be added: its set opens to be filled in', async () => {
    renderDetail((await finishBench(2)).id)

    fireEvent.click(await screen.findByRole('button', { name: '+ Adicionar exercício' }))
    const picker = await screen.findByRole('dialog', { name: 'Adicionar exercício' })
    // findBy: the exercise list loads from the database asynchronously.
    fireEvent.change(await within(picker).findByRole('searchbox'), {
      target: { value: 'remada cavalinho' },
    })
    fireEvent.click(
      await within(picker).findByRole('button', { name: /Remada cavalinho/ }),
    )

    // Never done before: its set comes as 0 × 0, and the editor is already open.
    const editor = await screen.findByRole('dialog', {
      name: /Remada cavalinho · Série 1/,
    })
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Carga' }), {
      target: { value: '40' },
    })
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Repetições' }), {
      target: { value: '8' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Remada cavalinho' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('40 kg × 8')).toBeInTheDocument()
  })

  it('the duration of a workout left open can be corrected', async () => {
    const workout = await finishBench(2)
    // Forgotten open and finished 18 hours later (no timer: opening to finishing).
    const { startedAt } = (await db.workouts.get(workout.id))!
    await db.workouts.update(workout.id, {
      endedAt: startedAt + 18 * 60 * 60_000,
      timerStartedAt: null,
      timerStoppedAt: null,
    })
    renderDetail(workout.id)
    expect(await screen.findByText('1080 min')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Corrigir duração' }))
    const editor = await screen.findByRole('dialog', { name: 'Duração do treino' })
    fireEvent.change(within(editor).getByRole('textbox', { name: 'Duração' }), {
      target: { value: '65' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('65 min')).toBeInTheDocument()
  })

  it('a double tap on "Excluir" and then "Desfazer" brings the workout back with its sets', async () => {
    const workout = await finishBench(2)
    renderDetail(workout.id)

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir treino' }))
    const confirm = await screen.findByRole('dialog', { name: 'Excluir treino?' })
    const button = within(confirm).getByRole('button', { name: 'Excluir' })
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer' }))

    await waitFor(async () =>
      expect((await db.workouts.get(workout.id))?.deletedAt).toBeNull(),
    )
    const sets = await listWorkoutSets(db, workout.id)
    expect(sets).toHaveLength(2)
  })

  it('deleting a set offers "Desfazer", and "+ Série" logs a forgotten one', async () => {
    renderDetail((await finishBench(2)).id)

    fireEvent.click(await screen.findByRole('button', { name: /^Editar série 2:/ }))
    const editor = await screen.findByRole('dialog', { name: /Série 2/ })
    fireEvent.click(within(editor).getByRole('button', { name: 'Excluir série' }))
    await waitFor(() => expect(screen.getAllByText('25 kg × 8')).toHaveLength(1))

    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(screen.getAllByText('25 kg × 8')).toHaveLength(2))

    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar série em Supino reto com barra' }),
    )
    await waitFor(() => expect(screen.getAllByText('25 kg × 8')).toHaveLength(3))
  })

  it('sets logged on the wrong exercise move to the right one, and it can be undone', async () => {
    renderDetail((await finishBench(2)).id)

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Trocar exercício: Supino reto com barra',
      }),
    )
    const picker = await screen.findByRole('dialog', {
      name: 'Qual foi o exercício certo?',
    })
    // The picker opens on the same muscle group, without the exercise being corrected.
    const options = await within(picker).findAllByRole('button', { name: /supino/i })
    expect(options.some((item) => /^Supino reto com barra/.test(item.textContent))).toBe(
      false,
    )
    fireEvent.click(options[0])

    expect(await screen.findByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Supino reto com barra' }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.getAllByText('25 kg × 8')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(
      await screen.findByRole('heading', { name: 'Supino reto com barra' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('25 kg × 8')).toHaveLength(2)
  })

  it('the only set of the workout cannot be deleted (the workout can)', async () => {
    renderDetail((await finishBench(1)).id)

    fireEvent.click(await screen.findByRole('button', { name: /^Editar série 1:/ }))
    const editor = await screen.findByRole('dialog', { name: /Série 1/ })

    expect(within(editor).getByRole('button', { name: 'Salvar' })).toBeInTheDocument()
    expect(
      within(editor).queryByRole('button', { name: 'Excluir série' }),
    ).not.toBeInTheDocument()
  })
  it('a note can be added to an exercise and then edited by tapping it', async () => {
    renderDetail((await finishBench(1)).id)

    fireEvent.click(await screen.findByRole('button', { name: /^Anotar:/ }))
    const editor = await screen.findByRole('dialog', {
      name: 'Nota · Supino reto com barra',
    })
    fireEvent.change(within(editor).getByLabelText('Nota do dia'), {
      target: { value: 'banco na posição 4' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar nota' }))

    expect(
      await screen.findByRole('button', {
        name: 'Editar nota de Supino reto com barra: banco na posição 4',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Editar nota:/ })).toBeInTheDocument()
  })
})

describe('post-workout summary', () => {
  it('finishing opens the detail with the summary; "Pronto" goes back to the Workout tab', async () => {
    const router = renderAt('/treino')
    fireEvent.click(await screen.findByRole('button', { name: /Upper A/ }))
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Concluir série 1 de / }))[0],
    )
    await screen.findByRole('button', { name: /^Desfazer série 1 de / })
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar treino' }))
    const dialog = await screen.findByRole('dialog', { name: 'Finalizar treino?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finalizar' }))

    const banner = await screen.findByRole('region', { name: 'Treino concluído' })
    // First Upper A ever: nothing to compare with yet.
    expect(
      await within(banner).findByText(/Primeira vez deste treino/),
    ).toBeInTheDocument()

    fireEvent.click(within(banner).getByRole('button', { name: 'Pronto' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/treino'))
  })

  /** The detail as it opens right after finishing (with the summary on top). */
  async function openJustFinished() {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    const router = createMemoryRouter(routes, {
      initialEntries: [
        { pathname: `/historico/${workout.id}`, state: { justFinished: true } },
      ],
    })
    render(<RouterProvider router={router} />)
    return screen.findByRole('region', { name: 'Treino concluído' })
  }

  it('offers a backup when the last one is a week old, and saving it hides the offer', async () => {
    await updateSettings(db, { lastBackupAt: Date.now() - 8 * 24 * 60 * 60 * 1000 })
    vi.stubGlobal('navigator', {
      ...navigator,
      canShare: () => true,
      share: () => Promise.resolve(),
    })
    try {
      const banner = await openJustFinished()
      expect(
        await within(banner).findByText('Último backup: há 8 dias'),
      ).toBeInTheDocument()

      fireEvent.click(within(banner).getByRole('button', { name: 'Fazer backup' }))

      await waitFor(() =>
        expect(
          within(banner).queryByRole('button', { name: 'Fazer backup' }),
        ).not.toBeInTheDocument(),
      )
      expect((await getSettings(db)).lastBackupAt).toBeGreaterThan(Date.now() - 60_000)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('does not offer a backup made in the last week', async () => {
    await updateSettings(db, { lastBackupAt: Date.now() - 2 * 24 * 60 * 60 * 1000 })

    const banner = await openJustFinished()

    expect(within(banner).getByRole('button', { name: 'Pronto' })).toBeInTheDocument()
    expect(
      within(banner).queryByRole('button', { name: 'Fazer backup' }),
    ).not.toBeInTheDocument()
  })

  it('opening the workout from the history does not show it', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)

    renderAt(`/historico/${workout.id}`)

    await screen.findByRole('heading', { level: 1, name: 'Upper A' })
    expect(
      screen.queryByRole('region', { name: 'Treino concluído' }),
    ).not.toBeInTheDocument()
  })
})

describe('a long history', () => {
  /**
   * `count` free workouts, one every other day going back from October 30, 2025, each
   * with one completed set: 15 in October and the rest in September.
   */
  async function createOldWorkouts(count: number) {
    for (let index = 0; index < count; index++) {
      const startedAt = new Date(2025, 9, 30 - index * 2, 18, 0).getTime()
      const workout = await createRecord(db.workouts, {
        routineId: null,
        startedAt,
        endedAt: startedAt + 3_600_000,
        timerStartedAt: null,
        timerStoppedAt: null,
        notes: '',
      })
      await createRecord(db.setEntries, {
        workoutId: workout.id,
        exerciseId: 'exercise-1',
        position: 0,
        weightKg: 50,
        reps: 10,
        type: 'normal',
        completedAt: startedAt + 60_000,
      })
    }
  }

  it('loads 20 workouts at a time, under a heading per month', async () => {
    await createOldWorkouts(25)
    renderAt('/historico')

    await waitFor(() =>
      expect(screen.getAllByRole('link', { name: /Treino livre/ })).toHaveLength(20),
    )
    expect(screen.getByText('Mostrando 20 de 25')).toBeInTheDocument()
    // The month count includes the workouts not loaded yet.
    const october = screen.getByRole('heading', { name: /outubro de 2025/ })
    expect(october).toHaveTextContent('15 treinos')
    expect(screen.getByRole('heading', { name: /setembro de 2025/ })).toHaveTextContent(
      '10 treinos',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    await waitFor(() =>
      expect(screen.getAllByRole('link', { name: /Treino livre/ })).toHaveLength(25),
    )
    expect(
      screen.queryByRole('button', { name: 'Carregar mais' }),
    ).not.toBeInTheDocument()
  })
})

describe('sets per muscle over 8 weeks', () => {
  it('opens from the weekly card and shows each muscle week by week', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA.routine.id)
    const [first, second] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await toggleSetCompleted(db, second.id)
    await finishWorkout(db, workout.id)
    const router = renderAt('/historico')

    fireEvent.click(await screen.findByRole('link', { name: /Ver as últimas 8 semanas/ }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/historico/volume'))
    expect(
      await screen.findByRole('img', {
        name: 'Peito: séries por semana, da mais antiga para esta: 0; 0; 0; 0; 0; 0; 0; 2',
      }),
    ).toBeInTheDocument()
  })
})

describe('progress per muscle over 8 weeks', () => {
  it('says which muscle is rising and opens its exercises', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    const DAY = 86_400_000
    // Bench at 25 kg five weeks ago, 30 kg today: +20% of estimated 1RM.
    for (const [weightKg, daysAgo] of [
      [25, 35],
      [30, 0],
    ]) {
      const workout = await startWorkout(db, upperA.routine.id)
      const [first] = await listWorkoutSets(db, workout.id)
      await updateSet(db, first.id, { weightKg })
      await toggleSetCompleted(db, first.id)
      await finishWorkout(db, workout.id)
      if (daysAgo > 0) {
        const at = Date.now() - daysAgo * DAY
        await db.workouts.update(workout.id, { startedAt: at, endedAt: at + 3_600_000 })
        await db.setEntries.update(first.id, { completedAt: at + 60_000 })
      }
    }
    renderAt('/historico/volume')

    const chest = await screen.findByRole('button', { name: /^Peito/ })
    expect(chest).toHaveTextContent('Subindo · +20%')
    expect(chest).toHaveTextContent('Supino reto com barra')

    fireEvent.click(chest)
    const sheet = await screen.findByRole('dialog', { name: 'Peito' })
    const link = within(sheet).getByRole('link', { name: /Supino reto com barra/ })
    expect(link).toHaveTextContent('Subindo · +20%')
    expect(link.getAttribute('href')).toMatch(/^\/exercicios\/.+/)
  })
})

describe('month and year review', () => {
  it('counts the month, its records and the exercise done the most', async () => {
    const [upperA] = await listRoutinesWithExercises(db)
    for (const weightKg of [25, 30]) {
      const workout = await startWorkout(db, upperA.routine.id)
      const [first] = await listWorkoutSets(db, workout.id)
      await updateSet(db, first.id, { weightKg })
      await toggleSetCompleted(db, first.id)
      await finishWorkout(db, workout.id)
    }
    const router = renderAt('/historico')

    fireEvent.click(await screen.findByRole('link', { name: /Seu mês e seu ano/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/historico/resumo'))

    const workouts = await screen.findByText('Treinos')
    expect(workouts.nextElementSibling).toHaveTextContent('2')
    expect(screen.getByText('Recordes').nextElementSibling).toHaveTextContent('1')
    // 25 × 8 → 30 × 8 is a record, but "Mais evoluiu" needs history before the period
    // and 3+ sessions in it (reviewStats.test.ts covers the rule): not shown here.
    expect(screen.queryByText('Mais evoluiu (1RM estimado)')).not.toBeInTheDocument()
    expect(screen.getByText('Mais feito').nextElementSibling).toHaveTextContent(
      'Supino reto com barra',
    )

    // The year includes the month; the future cannot be browsed.
    fireEvent.click(screen.getByRole('button', { name: 'Ano' }))
    expect(
      await screen.findByRole('heading', { name: String(new Date().getFullYear()) }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MAX_MONTHS_AHEAD, TrainingCalendar } from './TrainingCalendar'

type Props = Omit<ComponentProps<typeof TrainingCalendar>, 'offset' | 'onOffsetChange'>

/** The screen keeps the month shown; here a small state does it. */
function Calendar(props: Props) {
  const [offset, setOffset] = useState(0)
  return <TrainingCalendar {...props} offset={offset} onOffsetChange={setOffset} />
}

const NOW = new Date(2026, 10, 23, 19, 0).getTime() // Monday, November 23, 2026

describe('TrainingCalendar', () => {
  it('fills in the trained days of the month and counts them', () => {
    render(
      <Calendar
        workouts={[
          { id: 'w1', startedAt: new Date(2026, 10, 3, 18, 0).getTime() },
          { id: 'w2', startedAt: new Date(2026, 10, 20, 23, 30).getTime() }, // late night: still the 20th
          { id: 'w3', startedAt: new Date(2026, 9, 30, 18, 0).getTime() }, // October
        ]}
        now={NOW}
      />,
    )

    expect(screen.getByRole('heading', { name: 'novembro de 2026' })).toBeInTheDocument()
    expect(screen.getByText('2 treinos')).toBeInTheDocument()
    expect(screen.getByText(/3 de novembro: treinou/)).toBeInTheDocument()
    expect(screen.getByText(/20 de novembro: treinou/)).toBeInTheDocument()
  })

  it('the arrows go ahead too, up to a year', () => {
    render(<Calendar workouts={[]} now={NOW} />)
    const next = screen.getByRole('button', { name: 'Próximo mês' })

    fireEvent.click(next)
    expect(screen.getByRole('heading', { name: 'dezembro de 2026' })).toBeInTheDocument()

    for (let month = 1; month < MAX_MONTHS_AHEAD; month++) {
      fireEvent.click(next)
    }
    expect(screen.getByRole('heading', { name: 'novembro de 2027' })).toBeInTheDocument()
    expect(next).toBeDisabled()
  })

  it('the arrows go back through the months', () => {
    render(
      <Calendar
        workouts={[{ id: 'w4', startedAt: new Date(2026, 9, 30, 18, 0).getTime() }]}
        now={NOW}
      />,
    )
    expect(screen.getByText('0 treinos')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(screen.getByRole('heading', { name: 'outubro de 2026' })).toBeInTheDocument()
    expect(screen.getByText('1 treino')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeEnabled()
  })
})

describe('opening a trained day', () => {
  it('a trained day is a button that gives its workouts, earliest first', () => {
    const onOpenDay = vi.fn()
    const evening = { id: 'evening', startedAt: new Date(2026, 10, 3, 19, 0).getTime() }
    const morning = { id: 'morning', startedAt: new Date(2026, 10, 3, 7, 0).getTime() }
    render(
      <Calendar
        workouts={[
          evening,
          morning,
          { id: 'other', startedAt: new Date(2026, 10, 20).getTime() },
        ]}
        now={NOW}
        onOpenDay={onOpenDay}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /3 de novembro: treinou/ }))

    expect(onOpenDay).toHaveBeenCalledWith([morning, evening])
    // A day without a workout is not a button.
    expect(screen.queryByRole('button', { name: /^4$/ })).not.toBeInTheDocument()
  })

  it('without onOpenDay, no day is a button', () => {
    render(
      <Calendar
        workouts={[{ id: 'w', startedAt: new Date(2026, 10, 3).getTime() }]}
        now={NOW}
      />,
    )
    expect(
      screen.queryByRole('button', { name: /3 de novembro: treinou/ }),
    ).not.toBeInTheDocument()
  })
})

describe('opening a day ahead', () => {
  it('today and the days ahead are buttons that give the day; past days are not', () => {
    const onOpenPlanned = vi.fn()
    render(
      <Calendar
        workouts={[]}
        now={NOW}
        plan={['ua', null, null, 'la', null, null, null]}
        onOpenPlanned={onOpenPlanned}
      />,
    )

    // Thursday the 26th has a workout in the plan; Saturday the 28th has none.
    fireEvent.click(
      screen.getByRole('button', { name: /26 de novembro: treino planejado/ }),
    )
    expect(onOpenPlanned).toHaveBeenLastCalledWith(new Date(2026, 10, 26))
    fireEvent.click(screen.getByRole('button', { name: /28 de novembro: marcar treino/ }))
    expect(onOpenPlanned).toHaveBeenLastCalledWith(new Date(2026, 10, 28))
    // Today counts as ahead.
    expect(
      screen.getByRole('button', { name: /23 de novembro: treino planejado/ }),
    ).toBeInTheDocument()
    // The 20th is gone: nothing to schedule.
    expect(
      screen.queryByRole('button', { name: /20 de novembro/ }),
    ).not.toBeInTheDocument()
  })

  it('a trained day keeps opening its workout, even today', () => {
    const onOpenDay = vi.fn()
    const onOpenPlanned = vi.fn()
    const today = { id: 'today', startedAt: new Date(2026, 10, 23, 7, 0).getTime() }
    render(
      <Calendar
        workouts={[today]}
        now={NOW}
        onOpenDay={onOpenDay}
        onOpenPlanned={onOpenPlanned}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /23 de novembro: treinou/ }))

    expect(onOpenDay).toHaveBeenCalledWith([today])
    expect(onOpenPlanned).not.toHaveBeenCalled()
  })
})

describe('TrainingCalendar with a week plan', () => {
  it('marks the planned days still ahead, never the past ones', () => {
    // Monday (Upper A) and Thursday (Lower A); NOW is Monday the 23rd.
    render(
      <Calendar
        workouts={[]}
        now={NOW}
        plan={['ua', null, null, 'la', null, null, null]}
      />,
    )

    expect(screen.getByText(/23 de novembro: treino planejado/)).toBeInTheDocument()
    expect(screen.getByText(/26 de novembro: treino planejado/)).toBeInTheDocument()
    expect(screen.getByText(/30 de novembro: treino planejado/)).toBeInTheDocument()
    // Monday the 16th already passed: not marked (old plans are not kept).
    expect(screen.queryByText(/16 de novembro: treino planejado/)).not.toBeInTheDocument()
  })
})

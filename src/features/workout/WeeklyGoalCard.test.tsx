import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WeeklyGoalCard } from './WeeklyGoalCard'

describe('WeeklyGoalCard', () => {
  it('shows the streak and, when it was longer, the best streak ever', () => {
    render(
      <WeeklyGoalCard
        progress={{ done: 1, goal: 3, streakWeeks: 2, bestStreakWeeks: 9 }}
      />,
    )

    expect(screen.getByText('1 de 3 treinos')).toBeInTheDocument()
    expect(
      screen.getByText('2 semanas seguidas na meta · recorde: 9 semanas'),
    ).toBeInTheDocument()
  })

  it('the best streak alone when the current one is over, nothing extra when they are equal', () => {
    const { rerender } = render(
      <WeeklyGoalCard
        progress={{ done: 0, goal: 3, streakWeeks: 0, bestStreakWeeks: 4 }}
      />,
    )
    expect(screen.getByText('recorde: 4 semanas')).toBeInTheDocument()

    rerender(
      <WeeklyGoalCard
        progress={{ done: 3, goal: 3, streakWeeks: 4, bestStreakWeeks: 4 }}
      />,
    )
    expect(screen.getByText('4 semanas seguidas na meta')).toBeInTheDocument()
    expect(screen.queryByText(/recorde/)).not.toBeInTheDocument()
  })
})

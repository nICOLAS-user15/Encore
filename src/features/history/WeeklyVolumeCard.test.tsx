import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WeeklyVolumeCard } from './WeeklyVolumeCard'

describe('WeeklyVolumeCard', () => {
  it('lists the sets of each muscle group and the week total, and explains the halves', () => {
    render(
      <WeeklyVolumeCard
        week={{
          volumeKg: 1440,
          muscles: [
            { muscleGroup: 'back', sets: 4.5 },
            { muscleGroup: 'chest', sets: 1 },
            { muscleGroup: 'triceps', sets: 0.5 },
          ],
        }}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Esta semana' })).toBeInTheDocument()
    expect(screen.getByText('1.440 kg')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Séries da semana por grupo muscular' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Costas4,5 séries', 'Peito1 série', 'Tríceps0,5 série'])
    expect(screen.getByText(/Cada série conta meia/)).toBeInTheDocument()
  })

  it('with whole sets only, there is nothing to explain (and no "0 kg")', () => {
    render(
      <WeeklyVolumeCard
        week={{ volumeKg: 0, muscles: [{ muscleGroup: 'back', sets: 3 }] }}
      />,
    )

    expect(screen.queryByText(/conta meia/)).not.toBeInTheDocument()
    expect(screen.queryByText(/kg/)).not.toBeInTheDocument()
  })

  it('says when nothing was trained this week', () => {
    render(<WeeklyVolumeCard week={{ volumeKg: 0, muscles: [] }} />)

    expect(screen.getByText('Nenhum treino nesta semana ainda.')).toBeInTheDocument()
  })
})

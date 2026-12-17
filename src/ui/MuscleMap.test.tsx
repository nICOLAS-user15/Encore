import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MUSCLE_GROUPS } from '../db/types'
import { exerciseLevels, SECONDARY_LEVEL } from './muscleLevels'
import { MuscleMap } from './MuscleMap'
import { BACK_SHAPES, FRONT_SHAPES } from './muscleShapes'

describe('the body drawing', () => {
  it('has a piece for every muscle group of the app', () => {
    const drawn = new Set([...FRONT_SHAPES, ...BACK_SHAPES].map((shape) => shape.muscle))
    for (const muscle of MUSCLE_GROUPS) {
      expect(drawn.has(muscle), muscle).toBe(true)
    }
  })

  it('draws both sides of the body from one half', () => {
    // Every piece comes in a left and a right copy, in each view.
    expect(FRONT_SHAPES.length % 2).toBe(0)
    expect(BACK_SHAPES.length % 2).toBe(0)
  })

  it('an exercise lights its main muscle fully and the ones that help less', () => {
    expect(exerciseLevels('chest', ['triceps', 'shoulders'])).toEqual({
      chest: 1,
      triceps: SECONDARY_LEVEL,
      shoulders: SECONDARY_LEVEL,
    })
    // A muscle listed as both is the main one.
    expect(exerciseLevels('chest', ['chest'])).toEqual({ chest: 1 })
  })

  it('is an image with a description, or hidden when the text is next to it', () => {
    const { container, rerender } = render(
      <MuscleMap levels={{ chest: 1 }} label="Principal: Peito" />,
    )
    expect(screen.getByRole('img', { name: 'Principal: Peito' })).toBeInTheDocument()

    rerender(<MuscleMap levels={{ chest: 1 }} />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('lights only the pieces of the muscles asked for', () => {
    const { container } = render(<MuscleMap levels={{ glutes: 1, quads: 0.5 }} />)
    const lit = container.querySelectorAll('polygon.fill-text')
    const expected = [...FRONT_SHAPES, ...BACK_SHAPES].filter(
      (shape) => shape.muscle === 'glutes' || shape.muscle === 'quads',
    )
    expect(lit).toHaveLength(expected.length)
  })
})

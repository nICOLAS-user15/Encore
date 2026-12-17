import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

/** A sheet as screens use it: what it shows is cleared at the moment it closes. */
function SetSheet({ set }: { set: string | null }) {
  return (
    <Sheet open={set !== null} title={set ?? ''} onClose={() => {}}>
      {set && <p>Editing {set}</p>}
    </Sheet>
  )
}

describe('usePanel', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('leaves with the content it had, already out of reach, and then is gone', () => {
    // Not reduced motion, not a wide window.
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const { rerender } = render(<SetSheet set="Set 1" />)
    rerender(<SetSheet set={null} />)

    const leaving = screen.getByText('Editing Set 1').closest('section')
    expect(leaving).toHaveAttribute('inert')
    expect(leaving).toHaveAttribute('aria-hidden', 'true')
    expect(document.querySelector('dialog')).not.toHaveAttribute('open')

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.queryByText('Editing Set 1')).not.toBeInTheDocument()
  })

  it('opens from scratch when reopened while still leaving', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const { rerender } = render(<SetSheet set="Set 1" />)
    const first = screen.getByText('Editing Set 1').closest('section')
    rerender(<SetSheet set={null} />)
    rerender(<SetSheet set="Set 2" />)

    const second = screen.getByText('Editing Set 2').closest('section')
    expect(second).not.toBe(first)
    expect(second).not.toHaveAttribute('inert')
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByText('Editing Set 2')).toBeInTheDocument()
  })

  it('is gone at once when the system asks for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { rerender } = render(<SetSheet set="Set 1" />)
    rerender(<SetSheet set={null} />)
    expect(screen.queryByText('Editing Set 1')).not.toBeInTheDocument()
  })
})

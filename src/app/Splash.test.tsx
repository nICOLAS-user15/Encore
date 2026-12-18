import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Splash, SPLASH_DURATION_MS, SPLASH_OPEN_MS } from './Splash'
import { decideEntry, resetWelcome, useWelcomePhase } from './welcome'

beforeEach(() => {
  sessionStorage.clear()
  resetWelcome()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Shows the welcome phase, as the Workout tab reads it. */
function Phase() {
  return <p data-testid="phase">{useWelcomePhase()}</p>
}

describe('decideEntry', () => {
  it('plays every time the app is opened, but not on a reload of the open app', () => {
    expect(decideEntry()).toBe(true)

    // A reload or "Atualizar": the same session, straight to the app.
    expect(decideEntry()).toBe(false)

    // The app was closed and opened again (a new session).
    sessionStorage.clear()
    expect(decideEntry()).toBe(true)
  })

  it('does not play for those who asked for "reduce motion", and no welcome waits', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }))

    expect(decideEntry()).toBe(false)
    render(<Phase />)
    expect(screen.getByTestId('phase')).toHaveTextContent('none')
  })
})

describe('Splash', () => {
  it('opens onto the welcome when the curtain opens, and leaves after it', () => {
    vi.useFakeTimers()
    decideEntry()
    render(
      <>
        <Phase />
        <Splash show />
      </>,
    )
    expect(screen.getByTestId('splash')).toBeInTheDocument()
    expect(screen.getByTestId('phase')).toHaveTextContent('waiting')

    // `act` tells React that time has passed and it must update the screen.
    act(() => {
      vi.advanceTimersByTime(SPLASH_OPEN_MS)
    })
    expect(screen.getByTestId('phase')).toHaveTextContent('go')
    expect(screen.getByTestId('splash')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(SPLASH_DURATION_MS - SPLASH_OPEN_MS)
    })
    expect(screen.queryByTestId('splash')).not.toBeInTheDocument()
  })

  it('a tap skips it and the welcome plays at once', () => {
    vi.useFakeTimers()
    decideEntry()
    render(
      <>
        <Phase />
        <Splash show />
      </>,
    )

    fireEvent.click(screen.getByTestId('splash'))

    expect(screen.queryByTestId('splash')).not.toBeInTheDocument()
    expect(screen.getByTestId('phase')).toHaveTextContent('go')
  })

  it('shows nothing when the entry is not due', () => {
    render(<Splash show={false} />)

    expect(screen.queryByTestId('splash')).not.toBeInTheDocument()
  })
})

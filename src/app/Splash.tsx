import { useEffect, useState, type CSSProperties } from 'react'
import { Logo } from '../ui/Logo'
import { openWelcome } from './welcome'

/**
 * When the curtain starts to open onto the app (`--animate-curtain-*` in theme.css): the
 * Workout tab plays its welcome from this moment.
 */
export const SPLASH_OPEN_MS = 1900

/** Total duration of the entry: the curtain is open (1900 + 450 ms). */
export const SPLASH_DURATION_MS = 2350

/** The delay of one part of the entry (the times are explained in theme.css). */
function at(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms` }
}

/**
 * Entry animation: a bar is loaded (the bar draws itself, the plates go on), ENCORE prints
 * letter by letter and glitches once, the red light comes on, and a curtain opens from the
 * middle onto the app. It is outside the router, so switching tabs does not repeat it.
 */
export function Splash({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(show)

  useEffect(() => {
    if (!visible) {
      return
    }
    const open = window.setTimeout(openWelcome, SPLASH_OPEN_MS)
    const end = window.setTimeout(() => setVisible(false), SPLASH_DURATION_MS)
    return () => {
      window.clearTimeout(open)
      window.clearTimeout(end)
      // Never leaves the Workout tab waiting for a curtain that is gone.
      openWelcome()
    }
  }, [visible])

  if (!visible) {
    return null
  }

  return (
    // aria-hidden: it is visual only; screen readers go straight to the app.
    // overflow-hidden: the plates come from outside the screen and the curtain leaves it;
    // nothing may make the page wider (see "Nothing is wider than the screen").
    <div
      aria-hidden="true"
      data-testid="splash"
      // A tap skips the entry: whoever opens the app at the gym wants the workout, not the animation.
      onClick={() => setVisible(false)}
      className="fixed inset-0 z-50 overflow-hidden"
    >
      {/* The curtain: two halves (1px over the middle, so no seam shows the app). */}
      <div className="absolute inset-y-0 left-0 w-[calc(50%+1px)] bg-background animate-curtain-left" />
      <div className="absolute inset-y-0 right-0 w-[calc(50%+1px)] bg-background animate-curtain-right" />

      <div className="relative flex size-full flex-col items-center justify-center gap-10 animate-splash-fade">
        {/* The barbell: the bar, then two plates on each side, the heavier inside. */}
        <div className="relative flex h-24 w-72 items-center justify-between px-5">
          <div className="absolute inset-x-0 inset-y-0 my-auto h-1.5 rounded-sm bg-muted animate-splash-bar-draw" />
          <div className="relative flex items-center gap-1">
            <div
              className="h-16 w-3 rounded-sm bg-text animate-plate-in-left"
              style={at(420)}
            />
            <div
              className="h-24 w-4 rounded-sm bg-text animate-plate-in-left"
              style={at(300)}
            />
          </div>
          <div className="relative flex items-center gap-1">
            <div
              className="h-24 w-4 rounded-sm bg-text animate-plate-in-right"
              style={at(300)}
            />
            <div
              className="h-16 w-3 rounded-sm bg-text animate-plate-in-right"
              style={at(420)}
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-4">
          {/* ENCORE: printed letter by letter, then one print glitch with its red ghost.
              `forwards`: before its turn the glitch must not show its first frame. */}
          <span className="relative inline-block h-10">
            <span
              className="absolute inset-0 opacity-0 animate-glitch-ghost [&_path]:fill-accent"
              style={{ ...at(1300), animationFillMode: 'forwards' }}
            >
              <Logo variant="wordmark" className="h-full w-auto" />
            </span>
            <span
              className="block h-full animate-glitch"
              style={{ ...at(1300), animationFillMode: 'forwards' }}
            >
              <Logo variant="wordmark" className="splash-letters h-full w-auto" />
            </span>
          </span>
          {/* The red light: the app's single point of light, on once. */}
          <div className="h-1.5 w-28 origin-left rounded-sm bg-accent shadow-glow animate-splash-light" />
        </div>
      </div>
    </div>
  )
}

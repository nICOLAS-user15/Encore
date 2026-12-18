import { useEffect, useState } from 'react'
import { Logo } from '../ui/Logo'
import { openWelcome } from './welcome'

/**
 * When the curtain starts to open onto the app (`--animate-curtain-*` in theme.css): the
 * Workout tab plays its welcome from this moment.
 */
export const SPLASH_OPEN_MS = 1650

/** Total duration of the entry: the curtain is open (1650 + 450 ms). */
export const SPLASH_DURATION_MS = 2100

/**
 * Entry animation, a dark gym whose lights come on: the stamp shows faintly in the dark, a
 * band of light crosses the screen and lights it where it passes, "RE" switches on in red
 * with a jolt and one red flash, and a curtain opens from the middle onto the app. It is
 * outside the router, so switching tabs does not repeat it. Times in theme.css.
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
    // overflow-hidden: the band of light and the curtain cross the edges of the screen;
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

      <div className="relative flex size-full items-center justify-center animate-splash-fade">
        {/* The red flash as "RE" switches on. */}
        <div className="absolute inset-0 bg-accent animate-splash-flash" />
        <div className="relative h-56 animate-splash-thump">
          {/* In the dark: the stamp barely shows, all in one tone. */}
          <Logo
            variant="stamp"
            className="h-full w-auto opacity-10 animate-splash-ghost [&_path]:fill-text"
          />
          {/* Lit: uncovered by the light as it passes; "RE" waits dark for its turn. */}
          <div className="absolute inset-0 splash-lit animate-splash-reveal">
            <Logo variant="stamp" className="splash-re h-full w-auto" />
          </div>
        </div>
      </div>

      {/* The band of light crossing the screen. */}
      <div className="absolute inset-y-0 left-0 w-1/3 splash-beam animate-splash-sweep" />
    </div>
  )
}

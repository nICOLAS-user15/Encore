import { useId, useRef, type ReactNode } from 'react'
import { useI18n } from '../i18n/context'
import { cn } from '../lib/cn'
import { ArrowLeftIcon, CloseIcon } from './icons'
import { useModalDialog } from './useModalDialog'
import { useLastWhileOpen, usePanel } from './usePanel'
import { useSwipeToDismiss } from './useSwipeToDismiss'

type SheetProps = {
  open: boolean
  title: string
  onClose: () => void
  /**
   * Does tapping outside the sheet close it? Default: yes. Sheets with typed input (set editor)
   * use `false`: a wrong tap with a sweaty hand must not throw the value away.
   */
  dismissOnBackdrop?: boolean
  children: ReactNode
}

/**
 * Sheet that slides up from the bottom of the screen (easy to reach with the thumb).
 * Closes by tapping outside, the ← arrow ("Voltar") or Esc. On wide windows the same element
 * is a dialog in the middle of the page, with an × in the corner.
 *
 * It is a native `<dialog>` (see useModalDialog). It fills the whole screen and is
 * transparent; the visible sheet is the <section> pinned to the bottom.
 */
export function Sheet({
  open,
  title,
  onClose,
  dismissOnBackdrop = true,
  children,
}: SheetProps) {
  const titleId = useId()
  const { t } = useI18n()
  const ref = useModalDialog(open)
  const { visible, leaving, turn } = usePanel(open)
  const shownTitle = useLastWhileOpen(open, title)
  const shownChildren = useLastWhileOpen(open, children)
  // Drag the header down to close (the body scrolls, so only the header is the handle).
  const panelRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  useSwipeToDismiss({
    panel: panelRef,
    handle: headerRef,
    direction: 'down',
    open,
    onDismiss: onClose,
  })

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // The "close" event arrives from any path (Esc, back gesture, our
      // close()): we notify the parent, which keeps the state. Calling twice is harmless.
      // Only OUR dialog's close counts: React bubbles a nested dialog's "close" (a
      // confirmation inside this sheet) up here, which used to close both.
      onClose={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
      // Tap outside the sheet: the target is the <dialog> itself (the transparent area).
      onClick={(event) => {
        if (dismissOnBackdrop && event.target === event.currentTarget) {
          onClose()
        }
      }}
      className="panel m-0 size-full max-h-none max-w-none cursor-pointer flex-col justify-end border-0 bg-transparent lg:justify-center p-0 text-text backdrop:animate-fade-in backdrop:bg-background/85 open:flex"
    >
      {/* The content only exists while open (and for the moment it takes to leave): each
          opening starts from scratch and slides up again. */}
      {visible && (
        <section
          key={turn}
          ref={panelRef}
          inert={leaving}
          aria-hidden={leaving || undefined}
          className={cn(
            'pb-safe mx-auto flex max-h-[92dvh] w-full max-w-xl cursor-auto flex-col rounded-t-md border-t border-line-strong bg-surface-high shadow-raised lg:max-h-[85dvh] lg:rounded-md lg:border',
            leaving
              ? 'animate-sheet-out lg:animate-fade-out'
              : 'animate-sheet-in lg:animate-screen-in',
          )}
        >
          {/* Arrow on the left, like the "Voltar" of inner screens: same gesture, same place. */}
          <header
            ref={headerRef}
            className="flex touch-none items-center gap-1 border-b border-line py-2 pr-4 pl-1 lg:flex-row-reverse lg:justify-between lg:pr-1 lg:pl-4"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.back}
              className="flex size-12 shrink-0 items-center justify-center hover:text-muted active:text-muted [&>svg]:size-6"
            >
              <ArrowLeftIcon className="lg:hidden" />
              <CloseIcon className="max-lg:hidden" />
            </button>
            <h2
              id={titleId}
              // Wraps instead of truncating: "Supino inclinado com halteres · Série 2" must
              // keep its set number on a 320px screen.
              className="min-w-0 font-display text-2xl leading-tight font-bold text-balance break-words uppercase"
            >
              {shownTitle}
            </h2>
          </header>
          {/* overscroll-contain: scrolling the sheet does not drag the page behind it. */}
          <div className="overflow-x-hidden overflow-y-auto overscroll-contain p-4">
            {shownChildren}
          </div>
        </section>
      )}
    </dialog>
  )
}

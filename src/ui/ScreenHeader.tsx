import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/cn'

/*
 * One header line for the whole app: the bar with menu/back/settings lives in AppLayout,
 * and each screen's title goes INTO it through a portal (the same idea as BottomDock).
 * When the title had its own block under the bar, the two took about 18% of a phone screen.
 */

type HeaderSlots = {
  /** 1 = the page's title; 2 = the title of something open inside a page (ListDetail). */
  level: 1 | 2
  /** Where the title goes. `null` = the bar is still mounting. */
  title: HTMLElement | null
  /** The bottom edge of the bar (workout progress). */
  edge: HTMLElement | null
  setTitle: (node: HTMLElement | null) => void
  setEdge: (node: HTMLElement | null) => void
}

/** `undefined` = no provider (e.g. a screen rendered alone in a test). */
const HeaderContext = createContext<HeaderSlots | undefined>(undefined)

export function HeaderProvider({
  level = 1,
  children,
}: {
  level?: 1 | 2
  children: ReactNode
}) {
  const [title, setTitle] = useState<HTMLElement | null>(null)
  const [edge, setEdge] = useState<HTMLElement | null>(null)
  return (
    <HeaderContext value={{ level, title, edge, setTitle, setEdge }}>
      {children}
    </HeaderContext>
  )
}

/** The space of the bar that receives the title. */
export function HeaderTitleSlot() {
  return <div ref={useContext(HeaderContext)?.setTitle} className="min-w-0 flex-1" />
}

/** The bottom edge of the bar, over its dividing line. */
export function HeaderEdgeSlot() {
  return (
    <div
      ref={useContext(HeaderContext)?.setEdge}
      className="absolute inset-x-0 -bottom-px empty:hidden lg:static lg:mt-4"
    />
  )
}

type ScreenHeaderProps = {
  title: string
  /** Small text under the title (e.g. date, context). */
  eyebrow?: string
  /** Something drawn on the bottom edge of the bar (the workout's progress). */
  edge?: ReactNode
}

/** Titles longer than this step down one size, so they wrap less and never get cut. */
const LONG_TITLE = 18

/**
 * The screen's title, inside the top bar. It wraps instead of being cut ("CONFIGURAÇ…"
 * lost its meaning); the bar grows with it. On wide windows it is the page's big heading.
 */
export function ScreenHeader({ title, eyebrow, edge }: ScreenHeaderProps) {
  const slots = useContext(HeaderContext)
  const Heading = slots?.level === 2 ? 'h2' : 'h1'
  const content = (
    <div className="animate-fade-in py-1 lg:py-0">
      <Heading
        className={cn(
          'font-display leading-tight font-bold break-words text-balance uppercase',
          title.length > LONG_TITLE ? 'text-xl' : 'text-2xl',
          slots?.level === 2 ? 'lg:text-4xl' : 'lg:text-5xl',
        )}
      >
        {title}
      </Heading>
      {eyebrow && (
        <p className="truncate text-xs text-muted lg:mt-1 lg:text-base">{eyebrow}</p>
      )}
    </div>
  )
  if (!slots) {
    return (
      <header className="px-4">
        {content}
        {edge}
      </header>
    )
  }
  return (
    <>
      {slots.title && createPortal(content, slots.title)}
      {edge && slots.edge && createPortal(edge, slots.edge)}
    </>
  )
}

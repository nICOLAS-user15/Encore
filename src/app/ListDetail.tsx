import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { HeaderProvider, HeaderTitleSlot } from '../ui/ScreenHeader'

type ListDetailProps = {
  /** The narrow column on the left. Its open item has `aria-current="page"`. */
  list: ReactNode
  /**
   * The open item's screen, as it is on a phone: its title goes over its own column.
   * `null` = nothing open: the list takes the whole width, and opening something does not
   * mount it again (what was typed in its search stays).
   */
  detail: ReactNode
  /** Id of the open item. */
  detailId: string | undefined
  /** The list has its items (it may still be loading when the page opens on an item). */
  listReady?: boolean
}

/**
 * A list with the open item next to it (wide windows only). The list scrolls on its own and
 * stays mounted while items change, so its search, its filters and its place are kept; the
 * links in it use `useReplaceDetail`, so "Voltar" leaves the pair instead of walking back
 * through every item opened.
 */
export function ListDetail({
  list,
  detail,
  detailId,
  listReady = true,
}: ListDetailProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const open = Boolean(detail) && detailId !== undefined

  useEffect(() => {
    // Another item: read it from its beginning.
    if (detailId !== undefined) {
      window.scrollTo(0, 0)
    }
  }, [detailId])

  useEffect(() => {
    // Bring it into view in the list, moving only the list (`scrollIntoView` would move
    // the page too). Already visible = it was just clicked: nothing moves.
    const column = listRef.current
    const current = listReady && column?.querySelector('[aria-current="page"]')
    if (!column || !current) {
      return
    }
    const box = column.getBoundingClientRect()
    const item = current.getBoundingClientRect()
    if (item.top < box.top || item.bottom > box.bottom) {
      column.scrollTop += item.top - box.top - box.height / 3
    }
  }, [detailId, listReady])

  return (
    <div
      className={cn(
        'px-4 pt-6',
        open &&
          'grid grid-cols-[18rem_minmax(0,1fr)] items-start gap-4 xl:grid-cols-[21rem_minmax(0,1fr)]',
      )}
    >
      <div
        ref={listRef}
        // 4rem = the site header, which is sticky too.
        className={cn(
          'pb-6',
          open &&
            'sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain pr-3',
        )}
      >
        {list}
      </div>
      {/* The detail brings its own side padding (px-4): the right one would be added twice. */}
      {open && (
        <div key={detailId} className="-mr-4 animate-screen-in">
          <HeaderProvider level={2}>
            <div className="px-4">
              <HeaderTitleSlot />
            </div>
            {detail}
          </HeaderProvider>
        </div>
      )}
    </div>
  )
}

import { useLocation } from 'react-router'
import { FIRST_PAGE, isFirstPage } from './routeHandle'

/**
 * Link props for an item of a `ListDetail` column: opening another item REPLACES the one
 * open, so "Voltar" goes to where the first one was opened from. Like every replace of a
 * first page, it carries the mark on (see routeHandle.ts).
 */
export function useReplaceDetail() {
  const location = useLocation()
  return { replace: true, state: isFirstPage(location) ? FIRST_PAGE : undefined } as const
}

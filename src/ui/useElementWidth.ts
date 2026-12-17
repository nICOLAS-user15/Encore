import { useLayoutEffect, useState } from 'react'

/** Width of an element in pixels, kept up to date; `fallback` until measured (and in jsdom). */
export function useElementWidth(fallback: number) {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(fallback)

  useLayoutEffect(() => {
    if (!node || typeof ResizeObserver === 'undefined') {
      return
    }
    const measure = () => setWidth(node.clientWidth || fallback)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, fallback])

  return [setNode, width] as const
}

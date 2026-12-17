import { useEffect, useState } from 'react'

/**
 * Holds the animations inside an element until it is on screen: a chart below the fold
 * would draw itself with nobody watching. Spread the result on the element; theme.css
 * pauses what is inside `[data-waiting]`.
 */
export function useReveal() {
  const [node, setNode] = useState<Element | null>(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (!node || seen) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true)
        }
      },
      { threshold: 0.2 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, seen])

  return { ref: setNode, 'data-waiting': seen ? undefined : '' } as const
}

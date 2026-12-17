import { useEffect, useRef, useState, type PointerEvent } from 'react'

/**
 * Which point of a chart is being read, by mouse or by finger.
 *
 * `indexAt` turns a horizontal position (0 = left edge, 1 = right edge) into the index of a
 * point. With a mouse the reading follows the pointer and goes away with it; with a finger it
 * stays after the tap (the finger was covering it) until a touch somewhere else. The chart
 * needs `touch-pan-y`: dragging sideways reads it, dragging up and down scrolls the page.
 */
export function useChartPointer(indexAt: (position: number) => number) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    if (active === null) {
      return
    }
    const clear = (event: globalThis.PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        setActive(null)
      }
    }
    document.addEventListener('pointerdown', clear)
    return () => document.removeEventListener('pointerdown', clear)
  }, [active])

  function read(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width > 0) {
      const position = (event.clientX - box.left) / box.width
      setActive(indexAt(Math.min(1, Math.max(0, position))))
    }
  }

  return {
    active,
    chartProps: {
      ref,
      onPointerDown: read,
      onPointerMove: read,
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse') {
          setActive(null)
        }
      },
    },
  }
}

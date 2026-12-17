/**
 * Whether JavaScript may animate: not when the system asks for reduced motion, nor when it
 * cannot be known (jsdom has no `matchMedia`). CSS animations do not need this: one rule in
 * theme.css turns them all off.
 */
export function prefersMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

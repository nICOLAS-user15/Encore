import { cn } from '../lib/cn'
import type { MuscleLevels } from './muscleLevels'
import {
  BACK_SHAPES,
  FRONT_SHAPES,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  type BodyShape,
} from './muscleShapes'

type MuscleMapProps = {
  levels: MuscleLevels
  /**
   * Accessible description ("Principal: Peito. Também: Tríceps"). Without it the drawing is
   * hidden from screen readers: use that when the same thing is written next to it.
   */
  label?: string
  className?: string
}

/**
 * A body, front and back, with the worked muscles lit. Lit = the TEXT colour, never the
 * accent (red is for the primary action and records); how much a muscle works is how
 * opaque it is. Only the 13 groups the app knows exist: the drawing is a map, not anatomy.
 */
export function MuscleMap({ levels, label, className }: MuscleMapProps) {
  return (
    <svg
      viewBox={`0 0 ${VIEW_WIDTH * 2} ${VIEW_HEIGHT}`}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      // The width comes from whoever uses it (`cn` does not merge classes: no default here).
      className={cn('h-auto', className)}
    >
      {[...FRONT_SHAPES, ...BACK_SHAPES].map((shape, index) => (
        <Piece key={index} shape={shape} level={levelOf(shape, levels)} />
      ))}
    </svg>
  )
}

function levelOf(shape: BodyShape, levels: MuscleLevels): number {
  const level = shape.muscle === null ? 0 : (levels[shape.muscle] ?? 0)
  return Math.min(1, Math.max(0, level))
}

function Piece({ shape, level }: { shape: BodyShape; level: number }) {
  const lit = level > 0
  return (
    <polygon
      points={shape.points}
      // The stroke has the fill's colour: it only rounds the corners a little.
      strokeWidth={0.8}
      strokeLinejoin="round"
      fillOpacity={lit ? level : undefined}
      strokeOpacity={lit ? level : undefined}
      className={cn(
        'transition-[fill-opacity] duration-300',
        lit
          ? 'animate-light-up fill-text stroke-text'
          : shape.muscle === null
            ? 'fill-surface-high stroke-surface-high'
            : 'fill-line stroke-line',
      )}
    />
  )
}

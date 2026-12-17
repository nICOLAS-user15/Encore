import type { MuscleGroup } from '../db/types'

/*
 * The drawing behind `MuscleMap`: a body seen from the front and from the back, made of
 * straight-edged pieces (the app's look: square strokes, no curves to speak of). Drawn by
 * hand, like the icons, so nothing is downloaded and nothing is licensed from anyone.
 *
 * Only the LEFT half of each view is written down (x from 0 to 50 of a 100 × 204 box);
 * `mirror` makes the right half, so the two sides can never drift apart.
 */

export type BodyShape = {
  /** `null` = a part that is no muscle group of the app (head, hands, knees, feet). */
  muscle: MuscleGroup | null
  /** SVG polygon points. */
  points: string
}

type Half = [muscle: MuscleGroup | null, points: number[]]

/** Width of one view; the back view is drawn one width to the right of the front one. */
export const VIEW_WIDTH = 100
export const VIEW_HEIGHT = 204

const HEAD: Half = [null, [50, 2, 56, 4, 58.5, 11, 57, 19, 53, 23, 50, 23.5]]
const NECK: Half = [null, [46, 23.5, 50, 25, 50, 30.5, 45, 30]]
const SHOULDER = [34, 33, 27, 35, 22, 41, 21, 50, 28, 48, 33, 41]
const UPPER_ARM = [21, 52, 28, 50, 31, 60, 29, 71, 22, 71, 19, 61]
const FOREARM: Half = ['forearms', [21, 73, 29, 73, 28, 86, 25, 97, 20, 96, 18, 84]]
const HAND: Half = [null, [20, 98.5, 25, 99.5, 25.5, 109, 21, 110, 19, 104]]
const KNEE: Half = [null, [36, 143, 44, 141, 45, 151, 37, 152]]
const LOWER_LEG: Half = ['calves', [36, 154, 45, 153, 46, 168, 43, 189, 38, 189, 34, 169]]
const FOOT: Half = [null, [37, 191, 44, 191, 45, 200, 33, 200]]

const FRONT: Half[] = [
  HEAD,
  NECK,
  ['traps', [44.5, 27, 44.5, 32, 35, 32.5]],
  ['shoulders', SHOULDER],
  ['chest', [35, 34, 49.4, 34, 49.4, 51, 39, 53, 32, 49, 34, 41]],
  ['biceps', UPPER_ARM],
  FOREARM,
  HAND,
  // The abs and the obliques are one group in the app ("core").
  ['core', [40, 55, 49.4, 53, 49.4, 91, 42, 87, 39, 72]],
  ['core', [32, 51, 38, 55, 37, 72, 40, 86, 34, 82, 33, 66]],
  [null, [33, 84, 41, 89, 49.4, 93, 49.4, 99, 31, 93]],
  ['quads', [30, 95, 44, 100, 45, 118, 44, 139, 36, 141, 31, 126, 28, 109]],
  ['adductors', [45.5, 100.5, 49.4, 101, 49.4, 119, 46.5, 133]],
  KNEE,
  LOWER_LEG,
  FOOT,
]

const BACK: Half[] = [
  HEAD,
  NECK,
  ['traps', [49.4, 26, 49.4, 57, 44, 45, 37, 33, 45, 31]],
  ['shoulders', SHOULDER],
  [
    'back',
    [35, 34.5, 36.5, 34.5, 43, 46, 49.4, 59, 49.4, 84, 38, 84, 34, 70, 32, 52, 34, 41],
  ],
  ['triceps', UPPER_ARM],
  FOREARM,
  HAND,
  ['glutes', [32, 86, 49.4, 86, 49.4, 104, 40, 108, 30, 103]],
  [
    'hamstrings',
    [29, 105, 40, 110, 45, 106, 45, 118, 44, 139, 36, 141, 31, 126, 28, 112],
  ],
  ['adductors', [46, 106, 49.4, 105, 49.4, 119, 46.5, 133]],
  KNEE,
  LOWER_LEG,
  FOOT,
]

function toPoints(points: number[], x: (value: number) => number): string {
  const pairs: string[] = []
  for (let i = 0; i < points.length; i += 2) {
    pairs.push(`${x(points[i])},${points[i + 1]}`)
  }
  return pairs.join(' ')
}

/** Both halves of a view, moved `offset` to the right. */
function mirror(halves: Half[], offset: number): BodyShape[] {
  return halves.flatMap(([muscle, points]) => [
    { muscle, points: toPoints(points, (x) => x + offset) },
    { muscle, points: toPoints(points, (x) => VIEW_WIDTH - x + offset) },
  ])
}

export const FRONT_SHAPES = mirror(FRONT, 0)
export const BACK_SHAPES = mirror(BACK, VIEW_WIDTH)

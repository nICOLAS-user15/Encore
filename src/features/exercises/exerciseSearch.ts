import { libraryExerciseOf } from '../../db/seed'
import { LANGUAGES, type Exercise, type MuscleGroup } from '../../db/types'
import { en } from '../../i18n/en'
import { pt } from '../../i18n/pt'
import { nameKey } from '../../lib/text'
import { NICKNAMES } from './nicknames'

/*
 * Exercise search. Every word typed must be found, in any order, in the names (both
 * languages), the nicknames or the main muscle: "supino halter", "voador", "dorsal".
 */

/** Other names for each muscle; the ones on screen come from the dictionaries. */
const MUSCLE_WORDS: Record<MuscleGroup, string> = {
  chest: 'peitoral pecs',
  back: 'costa dorsal dorsais lats',
  traps: 'trapezius',
  shoulders: 'deltoide delts',
  biceps: 'braço arms',
  triceps: 'braço arms',
  forearms: 'punho pegada grip',
  quads: 'perna coxa legs thighs',
  hamstrings: 'perna coxa isquiotibiais legs thighs',
  adductors: 'perna coxa virilha legs thighs groin',
  glutes: 'perna bumbum legs butt',
  calves: 'perna gêmeos legs calf',
  core: 'barriga abs abdominals',
}

/** Typed without meaning to search for them: "rosca com barra", "posterior de ombro". */
const FILLER_WORDS = new Set(
  'a as o os e de da do das dos com na no nas nos em para the of on with and'.split(' '),
)

/**
 * The words of a text, ready to compare. A word with a hyphen also counts joined, so
 * "pull up", "pull-up" and "pullup" are the same.
 */
function wordsOf(text: string): string[] {
  return nameKey(text)
    .split(' ')
    .flatMap((word) => {
      const parts = word.split(/[^\p{L}\p{N}]+/u).filter((part) => part !== '')
      return parts.length > 1 ? [...parts, parts.join('')] : parts
    })
}

/** What was typed, as words to look for. Empty = nothing to filter by. */
export function searchWords(query: string): string[] {
  const words = nameKey(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
  const meaningful = words.filter((word) => !FILLER_WORDS.has(word))
  return meaningful.length > 0 ? meaningful : words
}

/**
 * A typed word finds the words that start with it. A plural also finds its singular, but
 * only whole: "halteres" finds "halter", and "quads" must not find "quadril".
 */
function found(word: string, words: string[]): boolean {
  const singulars = word.endsWith('s')
    ? [word.slice(0, -1), word.replace(/e?s$/, '')]
    : []
  return words.some((item) => item.startsWith(word) || singulars.includes(item))
}

/**
 * Muscles need a whole word or at least 4 letters: "leg press" must not list every leg
 * exercise on its way to the name.
 */
function foundMuscle(word: string, words: string[]): boolean {
  return word.length >= 4 ? found(word, words) : words.includes(word)
}

function nicknamesOf(exercise: Exercise): readonly string[] {
  const id = libraryExerciseOf(exercise)?.id
  return id === undefined ? [] : (NICKNAMES[id] ?? [])
}

export type SearchMatch = {
  /** The nickname that made the exercise show up, when its name alone would not explain it. */
  nickname: string | null
}

/** `null` = the exercise is not what was searched for. */
export function matchExercise(exercise: Exercise, words: string[]): SearchMatch | null {
  const names = LANGUAGES.flatMap((language) => wordsOf(exercise.names[language]))
  const muscles = wordsOf(
    [
      pt.muscleGroups[exercise.muscleGroup],
      en.muscleGroups[exercise.muscleGroup],
      MUSCLE_WORDS[exercise.muscleGroup],
    ].join(' '),
  )
  const missing = words.filter(
    (word) => !found(word, names) && !foundMuscle(word, muscles),
  )
  if (missing.length === 0) {
    return { nickname: null }
  }
  const nicknames = nicknamesOf(exercise).map((text) => ({ text, words: wordsOf(text) }))
  if (!missing.every((word) => nicknames.some((item) => found(word, item.words)))) {
    return null
  }
  // Shown as the reason: the nickname with the most of what was typed.
  const score = (item: { words: string[] }) =>
    words.filter((word) => found(word, item.words)).length
  const best = nicknames.reduce((a, b) => (score(b) > score(a) ? b : a))
  return { nickname: best.text }
}

/**
 * Whether an exercise already answers to exactly this name (either language, or a nickname):
 * then there is nothing to create.
 */
export function isKnownAs(exercise: Exercise, name: string): boolean {
  const key = nameKey(name)
  return [
    ...LANGUAGES.map((language) => exercise.names[language]),
    ...nicknamesOf(exercise),
  ].some((text) => nameKey(text) === key)
}

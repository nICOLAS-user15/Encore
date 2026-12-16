import type { ExerciseTraits, Language } from '../db/types'

/*
 * Simple number formatting for the screen, in each language's standard
 * (Portuguese: decimal comma; English: point).
 * In components, use `format` from `useI18n()`, which already passes the current language.
 * For load with unit and kg/lb conversion, see `units.ts` (exercise 1).
 */

/** Locale code used by JavaScript's `toLocale...` APIs. */
export const LOCALES: Record<Language, string> = {
  pt: 'pt-BR',
  en: 'en-US',
}

/** pt: 12.5 -> "12,5" | en: 12.5 -> "12.5" | 100 -> "100" */
export function formatDecimal(value: number, language: Language = 'pt'): string {
  const text = String(value)
  return language === 'pt' ? text.replace('.', ',') : text
}

/**
 * What decides how a set reads. In a timed exercise the `reps` of a set are SECONDS, and a
 * load of 0 is not worth saying ("45 s", not "0 kg × 45 s"). In an assisted one the load is
 * help, so it reads as what it takes away: "−20 kg × 8".
 */
export type SetStyle = Pick<ExerciseTraits, 'measure' | 'loadType'>
const REPS: SetStyle = { measure: 'reps', loadType: 'external' }

/** The load of a set, without the unit: "25", or "−20" for 20 kg of help. */
export function formatLoad(
  weightKg: number,
  language: Language = 'pt',
  style: SetStyle = REPS,
): string {
  const sign = style.loadType === 'assisted' && weightKg > 0 ? '−' : ''
  return sign + formatDecimal(weightKg, language)
}

/** " s" after the number in a timed exercise; nothing after repetitions. */
function unitOf(style: SetStyle): string {
  return style.measure === 'time' ? ' s' : ''
}

/** The load part of a set ("25 kg × "), or nothing in a timed exercise without load. */
function loadPrefix(weightKg: number, language: Language, style: SetStyle): string {
  return style.measure === 'time' && weightKg === 0
    ? ''
    : `${formatLoad(weightKg, language, style)} kg × `
}

/** Rep range: (6, 10) -> "6–10" | (8, 8) -> "8" */
export function formatRepRange(min: number, max: number): string {
  return min === max ? String(min) : `${min}–${max}`
}

/** Target of a routine: (3, 6, 10) -> "3 × 6–10"; timed: "3 × 30–60 s" */
export function formatTarget(
  sets: number,
  repsMin: number,
  repsMax: number,
  style: SetStyle = REPS,
): string {
  return `${sets} × ${formatRepRange(repsMin, repsMax)}${unitOf(style)}`
}

/** A set: (25, 8) -> "25 kg × 8"; timed: "45 s", or "10 kg × 45 s" with added load */
export function formatSet(
  weightKg: number,
  reps: number,
  language: Language = 'pt',
  style: SetStyle = REPS,
): string {
  return `${loadPrefix(weightKg, language, style)}${reps}${unitOf(style)}`
}

/** Reference of a routine: (25, 8) -> "25 kg × 8" | (15, null) -> "15 kg" */
export function formatReference(
  weightKg: number,
  reps: number | null,
  language: Language = 'pt',
  style: SetStyle = REPS,
): string {
  return reps === null
    ? `${formatLoad(weightKg, language, style)} kg`
    : formatSet(weightKg, reps, language, style)
}

/**
 * Summary of several sets. Same load in all: "25 kg × 8, 8, 7".
 * Different loads: "30 kg × 10 · 27,5 kg × 8".
 */
export function formatSetsSummary(
  sets: Array<{ weightKg: number; reps: number }>,
  language: Language = 'pt',
  style: SetStyle = REPS,
): string {
  if (sets.length === 0) {
    return ''
  }
  const sameWeight = sets.every((set) => set.weightKg === sets[0].weightKg)
  if (sameWeight) {
    const reps = sets.map((set) => set.reps).join(', ')
    return `${loadPrefix(sets[0].weightKg, language, style)}${reps}${unitOf(style)}`
  }
  return sets.map((set) => formatSet(set.weightKg, set.reps, language, style)).join(' · ')
}

/** Volume rounded with a thousands separator: pt "12.341 kg" | en "12,341 kg" */
export function formatVolume(kg: number, language: Language = 'pt'): string {
  return `${Math.round(kg).toLocaleString(LOCALES[language])} kg`
}

/**
 * Reads a number typed by the user, accepting a comma or a point.
 * Returns `null` if the text is not a valid number.
 * "12,5" -> 12.5 | "abc" -> null | "" -> null
 */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(',', '.')
  if (normalized === '') {
    return null
  }
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

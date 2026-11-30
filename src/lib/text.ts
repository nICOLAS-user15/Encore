/**
 * Key for comparing names: no accents, lowercase, no spaces at the ends, and
 * repeated spaces become one. "Elevação  Lateral" and "elevacao lateral"
 * produce the same key.
 */
export function nameKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

/** Longest name (routine, split, exercise): fits a title, and the backup check takes it. */
export const MAX_NAME_LENGTH = 80
/** Longest free-text note (routine, split, routine item). */
export const MAX_NOTES_LENGTH = 1000

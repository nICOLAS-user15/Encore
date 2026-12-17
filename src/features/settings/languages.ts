import type { Language } from '../../db/types'

/** Each language written IN ITSELF: someone who cannot read the current language recognizes theirs. */
export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string }> = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'English' },
]

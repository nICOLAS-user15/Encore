/** The part of the day the greeting on the Workout tab speaks to. */
export type DayPart = 'morning' | 'afternoon' | 'evening'

/**
 * "Bom dia" from 5:00, "Boa tarde" from 12:00, "Boa noite" from 18:00 and through the small
 * hours (whoever trains at 1:00 is still in their night), in local time.
 */
export function dayPartOf(timestamp: number): DayPart {
  const hour = new Date(timestamp).getHours()
  if (hour >= 5 && hour < 12) {
    return 'morning'
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon'
  }
  return 'evening'
}

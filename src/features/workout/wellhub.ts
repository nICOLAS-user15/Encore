/*
 * The check-in shortcut to Wellhub (a gym pass: the check-in is made in ITS app, at the gym).
 *
 * Encore only opens that app: Wellhub has no public API for another app to check in, so
 * there is nothing to send or read. It is plain navigation, like the Google Calendar link:
 * the app makes no request and the Content-Security-Policy stays closed.
 */

/** Wellhub's site, for a computer (there is no app to open there). */
export const WELLHUB_URL = 'https://wellhub.com/'

/**
 * The address the Wellhub APPS answer to. It is the old domain on purpose: only
 * gympass.com publishes the files that hand its links to the app (`assetlinks.json` for
 * Android, `apple-app-site-association` for iOS, which lists "/"). wellhub.com publishes
 * neither, so a link to it always opened the site in the browser.
 */
export const WELLHUB_APP_HOST = 'gympass.com'
export const WELLHUB_APP_URL = `https://${WELLHUB_APP_HOST}/`

/** The Android app (still published under its old name, Gympass). */
const ANDROID_PACKAGE = 'com.gympass'

/**
 * Where "Check-in no Wellhub" goes.
 *
 * - Android: an `intent:` address asks for the app itself by its package. No
 *   `browser_fallback_url` on purpose: without one, a phone that cannot open the app goes
 *   to its Play Store page (which has "Abrir"/"Instalar") instead of a site where nobody
 *   can check in.
 * - iPhone: the app's own link (a universal link; it must be a tap on a link to another
 *   domain, which this is).
 * - Anywhere else: the site.
 */
export function wellhubLink(userAgent: string): { url: string; newTab: boolean } {
  if (/Android/i.test(userAgent)) {
    return {
      url: `intent://${WELLHUB_APP_HOST}/#Intent;scheme=https;package=${ANDROID_PACKAGE};end`,
      // An intent leaves the page where it is; a new tab would stay behind, empty.
      newTab: false,
    }
  }
  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    return { url: WELLHUB_APP_URL, newTab: true }
  }
  return { url: WELLHUB_URL, newTab: true }
}

/*
 * The shortcut to Wellhub (a gym pass: the check-in is made in ITS app, at the gym).
 *
 * Encore only opens that app: Wellhub has no public API for another app to check in, so
 * there is nothing to send or read. It is plain navigation, like the Google Calendar link:
 * the app makes no request and the Content-Security-Policy stays closed.
 */

/** Wellhub's site: opens the app where the phone hands its links to it, the site elsewhere. */
export const WELLHUB_URL = 'https://wellhub.com/'

/** The Android app (still published under its old name, Gympass). */
const ANDROID_PACKAGE = 'com.gympass'

/**
 * Where "Abrir Wellhub" goes. On Android, an `intent:` address asks for the app itself by
 * its package (a plain link may open the site in the browser instead), and falls back to
 * the site when the app is not installed. Everywhere else, the site's address.
 */
export function wellhubLink(userAgent: string): { url: string; newTab: boolean } {
  if (/Android/i.test(userAgent)) {
    const fallback = encodeURIComponent(WELLHUB_URL)
    return {
      url: `intent://wellhub.com/#Intent;scheme=https;package=${ANDROID_PACKAGE};S.browser_fallback_url=${fallback};end`,
      // An intent leaves the page where it is; a new tab would stay behind, empty.
      newTab: false,
    }
  }
  return { url: WELLHUB_URL, newTab: true }
}

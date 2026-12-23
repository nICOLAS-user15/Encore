import { describe, expect, it } from 'vitest'
import { WELLHUB_APP_URL, WELLHUB_URL, wellhubLink } from './wellhub'

const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

describe('wellhubLink', () => {
  it('asks Android for the app itself, at the address the app answers to', () => {
    const { url, newTab } = wellhubLink(ANDROID)

    // wellhub.com is not handed to the app: only gympass.com is.
    expect(url).toBe('intent://gympass.com/#Intent;scheme=https;package=com.gympass;end')
    expect(newTab).toBe(false)
  })

  it('has no site fallback on Android, so a failure lands on the app store page', () => {
    expect(wellhubLink(ANDROID).url).not.toContain('browser_fallback_url')
  })

  it("opens the app's own link on an iPhone", () => {
    expect(wellhubLink(IPHONE)).toEqual({ url: WELLHUB_APP_URL, newTab: true })
    expect(WELLHUB_APP_URL).toBe('https://gympass.com/')
  })

  it('opens the site in a new tab on a computer', () => {
    expect(wellhubLink(DESKTOP)).toEqual({ url: WELLHUB_URL, newTab: true })
  })
})

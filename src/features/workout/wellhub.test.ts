import { describe, expect, it } from 'vitest'
import { WELLHUB_URL, wellhubLink } from './wellhub'

const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

describe('wellhubLink', () => {
  it('asks Android for the app itself, with the site as the fallback', () => {
    const { url, newTab } = wellhubLink(ANDROID)

    expect(url).toMatch(/^intent:\/\/wellhub\.com\/#Intent;/)
    expect(url).toContain(';package=com.gympass;')
    expect(url).toContain(`;S.browser_fallback_url=${encodeURIComponent(WELLHUB_URL)};`)
    expect(url).toMatch(/;end$/)
    expect(newTab).toBe(false)
  })

  it('opens the site in a new tab on an iPhone and on a computer', () => {
    expect(wellhubLink(IPHONE)).toEqual({ url: WELLHUB_URL, newTab: true })
    expect(wellhubLink(DESKTOP)).toEqual({ url: WELLHUB_URL, newTab: true })
  })
})

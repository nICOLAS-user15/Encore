import type { NavigationType } from 'react-router'

/** The tabs, in the order they are on screen. */
const TABS = ['/treino', '/rotinas', '/exercicios', '/historico']

/** Where a new screen comes from: `forward` = the right, `back` = the left, `rise` = below. */
export type ScreenMotion = 'forward' | 'back' | 'rise'

function tabOf(pathname: string): number {
  return TABS.findIndex((tab) => pathname === tab || pathname.startsWith(`${tab}/`))
}

function depthOf(pathname: string): number {
  return pathname.split('/').filter(Boolean).length
}

/**
 * The direction of a screen change on a phone, so moving around feels like one place: the
 * tabs are side by side (the one on the right comes from the right), an inner screen comes
 * from the right and leaves to the right.
 */
export function screenMotion(
  from: string,
  to: string,
  type: `${NavigationType}`,
): ScreenMotion {
  const fromTab = tabOf(from)
  const toTab = tabOf(to)
  if (fromTab !== -1 && toTab !== -1 && fromTab !== toTab) {
    return toTab > fromTab ? 'forward' : 'back'
  }
  if (type === 'POP') {
    return 'back'
  }
  // To or from a screen outside the tabs (body weight, settings, about): it is "further in".
  if ((fromTab === -1) !== (toTab === -1)) {
    return toTab === -1 ? 'forward' : 'back'
  }
  const deeper = depthOf(to) - depthOf(from)
  return deeper > 0 ? 'forward' : deeper < 0 ? 'back' : 'rise'
}

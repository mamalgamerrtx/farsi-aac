import { useSyncExternalStore } from 'react'

// Keep in step with the same width in styles.css.
const query = '(max-width: 699px)'

const subscribe = (listener: () => void) => {
  const media = window.matchMedia?.(query)
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

/** True when the screen is too narrow for all ten columns. */
export const useIsPhone = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false)

const low = '(max-height: 480px)'
const subscribeLow = (listener: () => void) => {
  const media = window.matchMedia?.(low)
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

/** True for a phone on its side. */
export const useIsLow = () =>
  useSyncExternalStore(subscribeLow, () => window.matchMedia?.(low).matches ?? false)

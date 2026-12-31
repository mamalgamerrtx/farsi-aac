import { useEffect, useEffectEvent, useState } from 'react'
import { motionFinder, type Felt, type MotionChoice } from './motion'

type Asker = { requestPermission?: () => Promise<PermissionState> } | undefined
const asker = () => window.DeviceMotionEvent as unknown as Asker

/** Every browser on an iPhone or iPad says this. */
export const isApple = () => navigator.vendor.startsWith('Apple')

/** Nobody shakes or tilts a computer. */
export const canMove = () => 'DeviceMotionEvent' in window && !!window.matchMedia?.('(pointer: coarse)').matches

const onSide = () => (screen.orientation?.angle ?? 0) % 180 === 90

/** Tells about every shake and tilt while `works` is true. Without a yes, the browser sends nothing. After it, this listens anew. */
export function useFeel(works: boolean, { shake, tilt }: MotionChoice, allowed: boolean, onFelt: (felt: Felt) => void) {
  const feel = useEffectEvent(onFelt)
  useEffect(() => {
    if (!works) return
    const finder = motionFinder({ shake, tilt })
    const onMotion = (event: DeviceMotionEvent) => {
      const felt = finder.feel(event, onSide())
      if (felt) feel(felt)
    }
    const onTouch = (event: Event) => finder.touch(event.timeStamp)
    const touches = ['pointerdown', 'pointerup', 'pointercancel']
    window.addEventListener('devicemotion', onMotion)
    for (const touch of touches) window.addEventListener(touch, onTouch, true)
    return () => {
      window.removeEventListener('devicemotion', onMotion)
      for (const touch of touches) window.removeEventListener(touch, onTouch, true)
    }
  }, [works, shake, tilt, allowed])
}

/**
 * Asks the phone whether the app may feel movement. `on` is true when a setting needs it.
 *
 * An iPhone or iPad lets a page feel movement only after its owner allows it. It forgets that
 * when the app is closed, and asks again only from a press. So `ask` belongs in a press: the
 * one that turns a setting on, and a later one in every new visit. One answer is for shaking
 * and tilting together. A no stays a no until the app is opened anew, so it turns the settings
 * off. Other phones allow it without asking, unless their owner has changed that.
 */
export function useMotionAccess(on: boolean, onRefused: () => void) {
  const [allowed, setAllowed] = useState(() => !asker()?.requestPermission)
  const [refused, setRefused] = useState(false)

  async function ask() {
    if (allowed) return
    try {
      const answer = await asker()!.requestPermission!()
      setAllowed(answer === 'granted')
      setRefused(answer === 'denied')
      if (answer === 'denied') onRefused()
    } catch {
      // It can't ask without a press. The next press asks.
    }
  }

  // After a reload or an update, an iPhone still knows its answer and gives it without a question.
  useEffect(() => {
    if (on && isApple()) void ask()
  }, [])

  return { ask, allowed, refused }
}

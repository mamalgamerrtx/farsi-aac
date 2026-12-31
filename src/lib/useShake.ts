import { useEffect, useEffectEvent, useState } from 'react'
import { shakeFinder, withoutGravity } from './shake'

type Asker = { requestPermission?: () => Promise<PermissionState> } | undefined
const asker = () => window.DeviceMotionEvent as unknown as Asker

/** Every browser on an iPhone or iPad says this. */
export const isApple = () => navigator.vendor.startsWith('Apple')

/** Nobody shakes a computer. */
export const canShake = () => 'DeviceMotionEvent' in window && !!window.matchMedia?.('(pointer: coarse)').matches

/**
 * Notices a shake of the phone. `on` is the setting, and `listens` is true while there is something to clear.
 *
 * An iPhone or iPad lets a page feel movement only after its owner allows it. It forgets that
 * when the app is closed, and asks again only from a press. So `ask` belongs in a press: the
 * one that turns the setting on, and a later one in every new visit. A no stays a no until
 * the app is opened anew, so it turns the setting off. Other phones allow it without asking,
 * unless their owner has changed that.
 */
export function useShake({ on, listens, onShake, onRefused }: { on: boolean; listens: boolean; onShake: () => void; onRefused: () => void }) {
  const [allowed, setAllowed] = useState(() => !asker()?.requestPermission)
  const [refused, setRefused] = useState(false)
  const shaken = useEffectEvent(onShake)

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

  // Without a yes, the browser sends nothing.
  const works = on && listens
  useEffect(() => {
    if (!works) return
    const isShake = shakeFinder()
    const push = withoutGravity()
    const onMotion = (event: DeviceMotionEvent) => {
      const felt = push(event, event.timeStamp)
      if (felt && isShake(felt, event.timeStamp)) shaken()
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [works])

  return { ask, refused }
}

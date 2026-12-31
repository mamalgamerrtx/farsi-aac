import { useEffect, useEffectEvent, useRef } from 'react'

/**
 * How long a finger rests before a word opens. The slow ones are for people who take their
 * time to let go, and mean a normal press.
 */
export const holdTimes = { fast: 250, normal: 400, slow: 800, slowest: 1500 }
export type HoldSpeed = keyof typeof holdTimes
/** With only a mouse there is nothing to hold or tap with. */
export const hasTouch = () => window.matchMedia?.('(any-pointer: coarse)')?.matches ?? true
/** How far a finger may shake. A swipe goes further, and turns the page like always. */
const shake = 16
/** After letting go, a trembling finger may press once more. That presses nothing. */
export const calmTime = 400

/**
 * Opens something when a finger or a pen rests on it. `find` says what a touch would open,
 * or nothing. A shorter touch is a normal press, and letting go never chooses anything.
 * A mouse has no use for it: on a computer, Space opens the wheel.
 *
 * What it returns is for a press that has opened something by itself. The next moment is
 * calm then too.
 */
export function useHold(time: number, find: (touched: Element) => (() => void) | undefined): () => void {
  const calmDown = useRef(() => {})
  const opensAt = useEffectEvent(find)
  const howLong = useEffectEvent(() => time)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let calm: ReturnType<typeof setTimeout> | undefined
    /** Where the finger went down, on something that can be held. */
    let from: { x: number; y: number } | undefined
    /** It has opened, and the finger is still down or has only just left. */
    let opened = false

    const rest = () => {
      opened = true
      clearTimeout(calm)
      calm = setTimeout(() => (opened = false), calmTime)
    }
    calmDown.current = rest
    const giveUp = () => {
      clearTimeout(timer)
      from = undefined
    }
    const onDown = (event: PointerEvent) => {
      giveUp()
      // A second finger is a pinch, not a hold.
      if (event.pointerType === 'mouse' || !event.isPrimary || opened || !(event.target instanceof Element)) return
      const open = opensAt(event.target)
      if (!open) return
      from = { x: event.clientX, y: event.clientY }
      timer = setTimeout(() => {
        opened = true
        open()
      }, howLong())
    }
    const onMove = (event: PointerEvent) => {
      if (from && !opened && Math.hypot(event.clientX - from.x, event.clientY - from.y) > shake) giveUp()
    }
    // Also when the browser takes the touch over, to scroll.
    const onUp = () => {
      giveUp()
      if (opened) rest()
    }
    /** The press that some phones send when the finger leaves. «نه» and the others that are always there are never held back. */
    const onClick = (event: MouseEvent) => {
      if (!opened || (event.target instanceof Element && event.target.closest('.quick'))) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    /** The phone's own menu for a long press. */
    const onMenu = (event: MouseEvent) => {
      if (from || opened) event.preventDefault()
    }
    /** Under an open menu, the page stays where it is. */
    const onSwipe = (event: TouchEvent) => {
      if (opened && event.cancelable) event.preventDefault()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    window.addEventListener('click', onClick, true)
    window.addEventListener('contextmenu', onMenu, true)
    // Here from the start: Safari ignores one that is added when the finger is already down.
    window.addEventListener('touchmove', onSwipe, { capture: true, passive: false })
    return () => {
      giveUp()
      clearTimeout(calm)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('contextmenu', onMenu, true)
      window.removeEventListener('touchmove', onSwipe, true)
    }
  }, [])
  return () => calmDown.current()
}

import { useEffect, useEffectEvent, type RefObject } from 'react'

/** Tells one turn of a wheel, or one swipe on a trackpad, from the many events that each sends. */
export function wheelReader() {
  let lastAt = -Infinity
  let lastSize = 0
  let turned = 0
  let turnedAt = -Infinity
  /** Gives 1 or -1 when it is time for the next page, or else 0. */
  return ({ deltaY, deltaMode, timeStamp }: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'timeStamp'>): number => {
    // Some browsers count lines instead of pixels.
    const delta = deltaMode === 1 ? deltaY * 40 : deltaY
    const size = Math.abs(delta)
    // After a swipe, a trackpad keeps sending ever smaller events. A bigger one later on is a new swipe.
    const isNew = timeStamp - lastAt > 150 || (size > 30 && size > lastSize * 1.5 && timeStamp - turnedAt > 200) || Math.sign(delta) === -Math.sign(turned)
    const keepsTurning = timeStamp - turnedAt > 500 && size >= 50
    if (isNew || keepsTurning) turned = 0
    lastAt = timeStamp
    lastSize = size
    const before = turned
    turned += delta
    if (Math.abs(before) >= 30 || Math.abs(turned) < 30) return 0
    turnedAt = timeStamp
    return Math.sign(delta)
  }
}

/** One turn of the wheel is one page, so a page never stops halfway. */
export function useWheelPages(area: RefObject<HTMLElement | null>, onTurn: (by: number) => void) {
  const turn = useEffectEvent(onTurn)
  useEffect(() => {
    const element = area.current
    if (!element) return
    const read = wheelReader()
    const onWheel = (event: WheelEvent) => {
      // With Ctrl or a pinch, it zooms.
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      event.preventDefault()
      const by = read(event)
      if (by) turn(by)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [area])
}

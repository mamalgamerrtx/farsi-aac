import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { pictureFor, type Item } from '../data/board'
import type { Group, GroupId } from '../data/feelings'
import { firstOf, lookAt, mapSize, spotOf, spots, type Spot } from '../lib/bubbleMap'
import { showItem } from '../lib/personal'
import { moves } from '../lib/fade'
import type { Settings } from '../lib/storage'
import { FitText } from './FitText'
import { PictureView } from './PictureView'
import { hue } from './Words'

interface Props {
  /** Where the map opens. */
  group: GroupId
  /** The word that is chosen. Its bubble has a ring. */
  chosen: string | undefined
  settings: Settings
  /** A bubble was pressed. */
  onPress: (item: Item) => void
  /** A finger has moved the map, and this bubble is in the middle now. */
  onMiddle: (item: Item, group: Group) => void
}

/** How long the map has to be still before the nearest bubble takes the middle, in milliseconds. */
const stillTime = 140

/**
 * All feelings as bubbles on one map. It moves with a finger in every direction, like any page
 * that scrolls. A press brings a bubble to the middle, so nobody has to drag.
 */
export function Bubbles({ group, chosen, settings, onPress, onMiddle }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLDivElement>(null)
  /** How big a bubble is now, with the gap beside it. */
  const size = useRef(120)
  /** The bubble that the map is on its way to, or that it rests on. */
  const goal = useRef<Spot>(spotOf(chosen ?? '') ?? firstOf(group))
  const touching = useRef(false)
  /** A finger or a wheel has moved the map, and not a press. */
  const moved = useRef(false)

  /** Draws every bubble for where the map is right now. */
  function draw() {
    const box = area.current
    if (!box || !map.current) return
    const flat = !moves()
    const unit = size.current
    for (const [i, bubble] of [...map.current.children].entries()) {
      const { x, y } = spots[i]!
      const { dx, dy, scale } = lookAt(x - box.scrollLeft / unit, y - box.scrollTop / unit, flat)
      ;(bubble as HTMLElement).style.transform = `translate(${(x + dx) * unit}px, ${(y + dy) * unit}px) translate(-50%, -50%) scale(${scale})`
    }
  }

  function goTo(spot: Spot, glide: boolean) {
    goal.current = spot
    const [left, top] = [spot.x * size.current, spot.y * size.current]
    area.current?.scrollTo?.({ left, top, behavior: glide && moves() ? 'smooth' : 'instant' })
    draw()
  }

  // The size of a bubble follows the room there is: about three in a row on a phone held upright.
  useLayoutEffect(() => {
    const box = area.current!
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = box
      size.current = Math.round(Math.max(88, Math.min(width / 2.95, height / 2.7, 150)))
      const style = map.current!.style
      style.setProperty('--bubble', `${size.current - 6}px`)
      // Half a screen on every side, so that every bubble can get to the middle.
      style.width = `${mapSize.width * size.current + width}px`
      style.height = `${mapSize.height * size.current + height}px`
      style.setProperty('--left', `${width / 2}px`)
      style.setProperty('--top', `${height / 2}px`)
      goTo(goal.current, false)
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const lastGroup = useRef(group)
  useEffect(() => {
    if (lastGroup.current !== group && goal.current.group.id !== group) goTo(firstOf(group), true)
    lastGroup.current = group
  }, [group])

  // After a drag, the bubble that is nearest to the middle takes it.
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined)
  function settle() {
    clearTimeout(rest.current)
    if (touching.current) return
    rest.current = setTimeout(() => {
      const box = area.current
      if (!box || !moved.current) return
      moved.current = false
      const far = ({ x, y }: Spot) => Math.hypot(x - box.scrollLeft / size.current, y - box.scrollTop / size.current)
      const nearest = spots.reduce((best, spot) => (far(spot) < far(best) ? spot : best))
      goTo(nearest, true)
      onMiddle(nearest.item, nearest.group)
    }, stillTime)
  }
  useEffect(() => () => clearTimeout(rest.current), [])

  const frame = useRef(0)
  function onScroll() {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(draw)
    settle()
  }

  return (
    <div
      ref={area}
      className="bubbles"
      dir="ltr"
      onScroll={onScroll}
      onTouchStart={() => {
        touching.current = true
        clearTimeout(rest.current)
      }}
      onTouchMove={() => (moved.current = true)}
      onTouchEnd={() => {
        touching.current = false
        settle()
      }}
      onTouchCancel={() => {
        touching.current = false
        settle()
      }}
      onWheel={() => (moved.current = true)}
    >
      <div ref={map} className="bubble-map">
        {spots.map((spot) => {
          const shown = showItem(spot.item, settings.polite)
          return (
            <button
              key={spot.item.id}
              type="button"
              className="bubble"
              lang="fa"
              dir="rtl"
              data-id={spot.item.id}
              aria-pressed={chosen === spot.item.id}
              style={{ ...hue(spot.group.hue), '--shade': (spot.y % 2) - (spot.x % 2) / 2 } as CSSProperties}
              onClick={() => {
                moved.current = false
                goTo(spot, true)
                onPress(spot.item)
              }}
            >
              {settings.pictures && <PictureView picture={pictureFor(spot.item.id)} />}
              <FitText text={shown.label} />
              {settings.showEnglish && <small className="english" lang="en" dir="ltr">{shown.english}</small>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

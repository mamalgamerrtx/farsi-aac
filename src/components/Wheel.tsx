import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { directions, nearest } from '../lib/arrows'
import { fadesOut } from '../lib/fade'
import { verbText, type VerbToken } from '../lib/grammar'
import { useTexts } from '../lib/texts'
import { verbChoices } from '../lib/verbChoices'

interface Props {
  /** The verb to change. Without one the wheel doesn't open. */
  verb: VerbToken | undefined
  polite: boolean
  /** Space writes a space right now. */
  off: boolean
  onChange: (verb: VerbToken) => void
}

/** How long Space is held before the wheel opens. A shorter press still presses a button, like always. */
const hold = 250
/** Someone who moves between buttons with the keyboard presses them with Space, and may be slow to let go. */
const holdOnButton = 700

// In the units of the drawing, which is 500 wide.
const rings = { form: [74, 152], person: [157, 238] } as const
/** Pointing past the edge still counts, up to here. */
const farthest = 290
/** Where each choice always is, in degrees from the top. A verb that lacks one leaves its place empty. */
const places = {
  form: { negative: 0, past: 90, command: 180, that_form: 270 },
  // One person on the right, where Farsi starts, and more than one on the left.
  person: { I: 30, you: 90, he_she: 150, they: 210, you_plural: 270, we: 330 },
} as const
type Ring = keyof typeof rings

const at = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180
  return [250 + radius * Math.sin(angle), 250 - radius * Math.cos(angle)] as const
}

/** A piece of a ring, with a thin gap on both sides that is as wide inside as outside. */
function wedge(ring: Ring, middle: number): string {
  const [inside, outside] = rings[ring]
  const half = ring === 'form' ? 45 : 30
  const point = (radius: number, side: 1 | -1) => at(radius, middle + side * (half - (2.5 / radius) * (180 / Math.PI))).map((n) => n.toFixed(1)).join(' ')
  return `M${point(outside, -1)}A${outside} ${outside} 0 0 1 ${point(outside, 1)}L${point(inside, 1)}A${inside} ${inside} 0 0 0 ${point(inside, -1)}Z`
}

interface Shown {
  id: string
  ring: Ring
  middle: number
  name: string
  text: string
  on: boolean
  next: VerbToken
}

/**
 * The forms of the verb around the middle of the screen, for as long as Space is held.
 * Point with the mouse or the arrow keys and let go to choose. Letting go in the middle,
 * or pressing Escape, changes nothing. «شکل‌های دیگه» has the same choices for everyone
 * who can't hold a key.
 */
export function Wheel({ verb, polite, off, onChange }: Props) {
  const t = useTexts()
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string>()
  /** `over` when the wheel closed while Space was still down. */
  const space = useRef<'up' | 'waiting' | 'open' | 'over'>('up')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const disc = useRef<HTMLDivElement>(null)
  const before = useRef<Element>(null)
  const mouse = useRef<[number, number]>(undefined)
  /** The person moves between buttons with the keyboard, not with the mouse. */
  const byKeys = useRef(false)

  const { forms, people } = verb ? verbChoices(verb, polite) : { forms: [], people: [] }
  const normal = forms.find(({ name }) => name === 'normal')
  // The normal form has no place of its own: it is where the form is that the verb has now. The middle shows that one.
  const now = verb && verb.form !== 'present' ? verb.form : 'negative'
  const choices: Shown[] = [
    ...forms.flatMap((form): Shown[] => {
      if (form.name === 'normal') return []
      const shown = normal && form.name === now ? normal : form
      return [{ ...shown, id: form.name, ring: 'form', middle: places.form[form.name], name: t.forms[shown.name] }]
    }),
    ...people.map((person): Shown => ({ ...person, id: person.name, ring: 'person', middle: places.person[person.name], name: t.people[person.name] })),
  ]
  const pointed = choices.find(({ id }) => id === chosen)

  function close(next?: VerbToken) {
    space.current = 'over'
    setOpen(false)
    if (before.current instanceof HTMLElement) before.current.focus({ preventScroll: true, focusVisible: byKeys.current } as FocusOptions)
    if (next) onChange(next)
  }

  const start = useEffectEvent(() => {
    if (!verb || off || document.querySelector('dialog[open]')) return void (space.current = 'over')
    space.current = 'open'
    before.current = document.activeElement
    mouse.current = undefined
    setChosen(undefined)
    setOpen(true)
  })
  // The button that had the focus would be pressed when Space goes up.
  useLayoutEffect(() => {
    if (open) disc.current?.focus({ preventScroll: true })
  }, [open])

  const onDown = useEffectEvent((event: KeyboardEvent) => {
    const isSpace = event.code === 'Space' || event.key === ' '
    if (space.current === 'open') {
      const direction = directions[event.key]
      if (event.key === 'Escape') close()
      else if (direction) {
        const spots = [...disc.current!.querySelectorAll<HTMLElement>('[data-id]')]
        const from = spots.find((spot) => spot.dataset.id === (chosen ?? '')) ?? spots[0]!
        const next = nearest(from, spots, direction)
        if (next) setChosen(next.dataset.id)
      }
    } else if (space.current === 'over' && isSpace && event.repeat) {
      // Still down after the wheel closed: it presses nothing.
    } else {
      if (event.key === 'Tab' || event.key in directions) byKeys.current = true
      if (!isSpace) return
      const { target } = event
      const onButton = target instanceof Element && target.closest('button')
      if (event.repeat) {
        if (space.current === 'waiting' && !onButton) event.preventDefault()
        return
      }
      space.current = 'up'
      if (!verb || off || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      if (target instanceof Element && target.closest('input, select, textarea, a, dialog')) return
      space.current = 'waiting'
      clearTimeout(timer.current)
      timer.current = setTimeout(start, onButton && byKeys.current ? holdOnButton : hold)
      // Nothing scrolls, and a button still hears its short press.
      if (!onButton) event.preventDefault()
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
  })
  const onUp = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Space' && event.key !== ' ') return
    clearTimeout(timer.current)
    const was = space.current
    if (was === 'open') close(pointed?.next)
    space.current = 'up'
    if (was !== 'open' && was !== 'over') return
    event.preventDefault()
    event.stopImmediatePropagation()
  })
  /** The key goes up in another window, so this one never hears it. */
  const onLeave = useEffectEvent(() => {
    clearTimeout(timer.current)
    if (space.current === 'open') close()
    space.current = 'up'
  })
  useEffect(() => {
    // Before every other listener: while the wheel is open, the keys belong to it.
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    window.addEventListener('blur', onLeave)
    const onPointer = () => (byKeys.current = false)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
      window.removeEventListener('blur', onLeave)
      window.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  if (!open || !verb) return null

  function onMove(x: number, y: number) {
    // The wheel can open under a mouse that lies still. That isn't pointing yet.
    mouse.current ??= [x, y]
    if (Math.hypot(x - mouse.current[0], y - mouse.current[1]) < 5) return
    mouse.current = [Infinity, Infinity]
    const box = disc.current!.getBoundingClientRect()
    const right = ((x - box.left) / box.width) * 500 - 250
    const up = 250 - ((y - box.top) / box.height) * 500
    const distance = Math.hypot(right, up)
    const ring: Ring = distance > (rings.form[1] + rings.person[0]) / 2 ? 'person' : 'form'
    const degrees = (Math.atan2(right, up) * 180) / Math.PI
    const near = (middle: number) => Math.abs(((degrees - middle + 540) % 360) - 180) <= (ring === 'form' ? 45 : 30)
    const found = distance >= rings.form[0] && distance <= farthest
      ? choices.find((choice) => choice.ring === ring && near(choice.middle))
      : undefined
    setChosen(found?.id)
  }

  const look = ({ id, on }: Shown) => `${on ? 'on' : ''} ${id === chosen ? 'pointed' : ''}`
  // Drawn last, so that its outline is on top.
  const inOrder = [...choices].sort((a, b) => Number(a.id === chosen) - Number(b.id === chosen))
  return (
    <div
      ref={fadesOut}
      className="wheel"
      onPointerMove={(event) => onMove(event.clientX, event.clientY)}
      onClick={() => close(pointed?.next)}
    >
      <div ref={disc} className="disc" tabIndex={-1} role="group" aria-label={t.verbForms}>
        <svg viewBox="0 0 500 500" aria-hidden="true">
          <circle className="under" cx="250" cy="250" r="242" />
          <circle cx="250" cy="250" r="66" />
          {inOrder.map((choice) => <path key={choice.id} d={wedge(choice.ring, choice.middle)} className={look(choice)} />)}
        </svg>
        {choices.map((choice) => {
          const [inside, outside] = rings[choice.ring]
          const [left, top] = at((inside + outside) / 2, choice.middle)
          return (
            <span key={choice.id} data-id={choice.id} className={look(choice)} dir={t.dir} aria-hidden="true" style={{ '--x': left, '--y': top } as CSSProperties}>
              {choice.name}
            </span>
          )
        })}
        <b data-id="" lang="fa" dir="rtl" className={pointed ? 'pointed' : ''} aria-live="polite" style={{ '--x': 250, '--y': 250 } as CSSProperties}>
          <span className="sr-only">{pointed?.name}</span>
          {pointed?.text ?? verbText(verb)}
        </b>
      </div>
    </div>
  )
}

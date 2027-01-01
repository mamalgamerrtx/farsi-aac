import { useLayoutEffect, useRef, useState } from 'react'
import { useFadeOut } from '../lib/fade'
import { tokenLabel, type Token } from '../lib/grammar'
import { otherAddress } from '../lib/otherForms'
import { useTexts } from '../lib/texts'
import { verbChoices, type VerbChoice } from '../lib/verbChoices'

/** A word that a finger rested on, or pressed where a tap opens it. */
export interface Held {
  /** The word, as a normal press on its card would add it. */
  token: Token
  /** Where it is in the message. A card on the board has no place there yet. */
  at?: number
  /** What was held. The menu opens beside it. */
  spot: HTMLElement
  /** From the card in the settings, to try the speed. It speaks, but nothing goes into the message. */
  isTrial?: boolean
}

interface Props {
  held: Held
  polite: boolean
  onChoose: (token: Token) => void
  onClose: () => void
}

/** Between the menu and everything around it. */
const gap = 8

type Box = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>

/** Where a menu of this size goes: under the word or above it, inside the room there is. */
export function placeBeside(word: Box, menu: { width: number; height: number }, room: Box): { top: number; left: number } {
  const below = word.bottom + gap
  const above = word.top - gap - menu.height
  let top = below
  if (below + menu.height > room.bottom) {
    // With no room on either side, it goes to the end that is further from the word.
    if (above >= room.top) top = above
    else top = word.top + word.bottom < room.top + room.bottom ? room.bottom - menu.height : room.top
  }
  const middle = (word.left + word.right - menu.width) / 2
  return { top, left: Math.max(room.left, Math.min(middle, room.right - menu.width)) }
}

/** All of the screen but the row that is always there, which someone may need right now. In the settings that is the tabs. On a phone on its side it is a column. */
export function roomBeside(app: Box, row: Box, side = gap): Box {
  const room = { top: app.top + side, bottom: app.bottom - side, left: app.left + side, right: app.right - side }
  if (row.right - row.left > row.bottom - row.top) {
    return row.top - app.top < app.bottom - row.bottom ? { ...room, top: row.bottom + gap } : { ...room, bottom: row.top - gap }
  }
  return row.left - app.left < app.right - row.right ? { ...room, left: row.right + gap } : { ...room, right: row.left - gap }
}

/**
 * The other forms of the word that was held. It waits until one is pressed, for as long as
 * it takes. «بستن», Escape or a press beside it changes nothing. «شکل‌های دیگه» has the same
 * forms for everyone who can't hold.
 */
export function HoldMenu({ held: { token, at, spot }, polite, onChoose, onClose }: Props) {
  const t = useTexts()
  const menu = useRef<HTMLDivElement>(null)
  const [kind, setKind] = useState<'forms' | 'people'>('forms')
  const onBoard = at === undefined
  const label = tokenLabel(token)
  const { forms, people } = token.kind === 'verb' ? verbChoices(token, polite) : { forms: [], people: [] }
  const address = otherAddress(token)

  useLayoutEffect(() => {
    const own = menu.current!
    const place = () => {
      const app = own.closest('.app')!
      // As far from the sides of the screen as everything else is.
      const side = parseFloat(getComputedStyle(app).getPropertyValue('--side')) || gap
      const room = roomBeside(app.getBoundingClientRect(), app.querySelector('.always, .tabs')!.getBoundingClientRect(), side)
      own.style.maxHeight = `${room.bottom - room.top}px`
      own.style.maxWidth = `${room.right - room.left}px`
      const { top, left } = placeBeside(spot.getBoundingClientRect(), own.getBoundingClientRect(), room)
      own.style.top = `${top}px`
      own.style.left = `${left}px`
    }
    place()
    // A screen reader goes on here, and back to the card afterwards.
    own.focus({ preventScroll: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('resize', place)
      if (own.contains(document.activeElement)) spot.focus({ preventScroll: true })
    }
  }, [spot])

  useFadeOut(menu)

  const choice = ({ name, on, next, text }: VerbChoice<string>, title: string) => (
    <button
      key={name}
      type="button"
      aria-pressed={on}
      data-form={name}
      aria-label={t.verbForm(title, text)}
      // In the message, pressing the form that it has takes that form away. A card has nothing to take away yet.
      onClick={() => onChoose(on && onBoard ? token : next)}
    >
      <b lang="fa">{text}</b>
      <small dir={t.dir}>{title}</small>
    </button>
  )
  // Both have their place all the time, so the menu keeps its size when they change.
  const shown = (of: typeof kind) => (kind === of ? undefined : ({ visibility: 'hidden' } as const))
  return (
    <div ref={menu} className="hold-menu" role="dialog" aria-label={t.verbForm(t.otherForms, label)} tabIndex={-1} data-arrows>
      <div className="hold-top">
        {/* Someone who was only slow to let go finds the word itself here. After a tap, it is the usual choice. */}
        {onBoard ? <button type="button" lang="fa" onClick={() => onChoose(token)}>{label}</button> : <b lang="fa">{label}</b>}
        <button type="button" className="hold-close" onClick={onClose}>{t.close}</button>
      </div>
      {address ? (
        <button type="button" aria-label={t.verbForm(t.people[address.polite ? 'you_plural' : 'you'], tokenLabel(address))} onClick={() => onChoose(address)}>
          <b lang="fa">{tokenLabel(address)}</b>
          <small dir={t.dir}>{t.people[address.polite ? 'you_plural' : 'you']}</small>
        </button>
      ) : (
        <div className="hold-kinds">
          <div className="hold-choices" role="group" aria-label={t.verbForms} style={shown('forms')}>
            {forms.map((form) => choice(form, t.forms[form.name]))}
          </div>
          {people.length > 0 && (
            <div className="hold-choices" data-many role="group" aria-label={t.forWhom} style={shown('people')}>
              {people.map((person) => choice(person, t.people[person.name]))}
            </div>
          )}
        </div>
      )}
      {people.length > 0 && (
        <button type="button" className="hold-other" onClick={() => setKind(kind === 'forms' ? 'people' : 'forms')}>
          {kind === 'forms' ? t.forWhom : t.verbForms}
        </button>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { verbForms } from '../data/board'
import {
  applySlot,
  people,
  verbText,
  withPerson,
  type StripSlot,
  type VerbToken,
} from '../lib/grammar'
import { FitText } from './FitText'

interface Props {
  verb: VerbToken | undefined
  polite: boolean
  showEnglish: boolean
  onChange: (verb: VerbToken) => void
}

const slots: { slot: Exclude<StripSlot, 'other_people'>; name: string; english: string }[] = [
  { slot: 'negative', name: 'منفی', english: 'not' },
  { slot: 'past', name: 'گذشته', english: 'past' },
  { slot: 'that_form', name: 'بعد از می‌خوام', english: 'after “want”' },
  { slot: 'command', name: 'به کسی بگو', english: 'telling someone' },
]

/** The part of the verb that changes: «درست نمی‌کنم» is shown as «نمی‌کنم». */
const changingPart = (verb: VerbToken) => verbText(verb)?.split(' ').slice(fixedWords(verb)).join(' ') ?? ''

/** How many words at the start stay the same in every form, like «درست» in «درست می‌کنم». */
function fixedWords(verb: VerbToken) {
  const forms = verbForms(verb.verb)
  const base = (forms.present?.I ?? forms.past?.he_she ?? '').split(' ')
  return base.length - 1
}

/** Five fixed buttons that change the last verb. They never move. */
export function VerbStrip({ verb, polite, showEnglish, onChange }: Props) {
  const [choosing, setChoosing] = useState(false)
  const peopleList = useRef<HTMLDivElement>(null)

  // A press anywhere else closes the list of people.
  useEffect(() => {
    if (!choosing) return
    const close = (event: MouseEvent) => {
      if (!peopleList.current?.contains(event.target as Node)) setChoosing(false)
    }
    document.addEventListener('click', close, true)
    return () => document.removeEventListener('click', close, true)
  }, [choosing])

  if (verb && choosing) {
    return (
      <div ref={peopleList} className="verb-strip people" role="group" aria-label="آدم‌های دیگه">
        {people.map(({ person, label }) => {
          const next = withPerson(verb, person)
          return (
            <button
              key={person}
              type="button"
              className="strip-button"
              disabled={!next}
              aria-pressed={verb.person === person}
              aria-label={next && `${label}: ${verbText(next)}`}
              onClick={() => {
                setChoosing(false)
                if (next && person !== verb.person) onChange(next)
              }}
            >
              {next && <FitText text={changingPart(next)} />}
              <small>{label}</small>
            </button>
          )
        })}
      </div>
    )
  }

  const forYou = verb && withPerson(verb, 'you')
  const forThem = verb && withPerson(verb, 'he_she')
  // «باید» is the same for everyone.
  const hasOthers = !!forYou && !!forThem && verbText(forYou) !== verbText(forThem)

  return (
    <div className="verb-strip" role="group" aria-label="شکل فعل">
      {slots.map(({ slot, name, english }) => {
        const next = verb && applySlot(verb, slot, polite)
        const on = !!verb && (slot === 'negative' ? verb.negative : verb.form === slot)
        const shown = next && (on ? verb : next)
        return (
          <button
            key={slot}
            type="button"
            className="strip-button"
            disabled={!next}
            aria-pressed={on}
            aria-label={shown ? `${name}: ${verbText(shown)}` : name}
            onClick={() => next && onChange(next)}
          >
            {shown && <FitText text={changingPart(shown)} />}
            <small>{showEnglish ? english : name}</small>
          </button>
        )
      })}
      <button
        type="button"
        className="strip-button"
        disabled={!hasOthers}
        onClick={() => setChoosing(true)}
      >
        {hasOthers && <FitText text="تو، اون…" />}
        <small>{showEnglish ? 'other people' : 'آدم‌های دیگه'}</small>
      </button>
    </div>
  )
}

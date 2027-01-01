import { useState } from 'react'
import { mine } from '../data/categories'
import { messageText, tokenLabel, type Token } from '../lib/grammar'
import { nextPlace } from '../lib/pages'
import { getPersonal, newId, saveButton, type OwnButton, type PersonalButton } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { Dialog } from './Dialog'
import { isWhole, moved, Sections, type Spot } from './Sections'

interface Props {
  /** The message that is being built. */
  tokens: Token[]
  /** Where the card goes, if that is known already. */
  section?: string
  onNew: () => void
  onClose: () => void
}

/** Where a card is until its section is chosen: in «کارت‌های من», which has room for 138. */
const newPlace = (section = mine) => nextPlace(section, getPersonal().buttons) ?? { page: 'favorites', place: { row: 1, column_from_right: 1 } }

export const blankButton = (section?: string): OwnButton => ({ kind: 'own', id: newId(), ...newPlace(section), label: '' })

/** One untouched word becomes a second button for it. Anything else is kept exactly as it was built. */
export function keptMessage(tokens: Token[]): PersonalButton {
  const base = { id: newId(), ...newPlace() }
  const [only] = tokens
  if (tokens.length === 1 && only) {
    if (only.kind === 'word') return { ...base, kind: 'word', item: only.id }
    const untouched = only.kind === 'verb' && !only.negative && only.form === only.startForm && only.person === 'I'
    if (untouched && only.form === 'present') return { ...base, kind: 'word', item: only.id }
  }
  return { ...base, kind: 'message', tokens }
}

/** Asks what the new card is: the message that is already there, or something new. Then a message only needs its section. */
export function AddDialog({ tokens, section, onNew, onClose }: Props) {
  const t = useTexts()
  const [isMessage, setMessage] = useState(false)
  const [spot, setSpot] = useState<Spot>({})
  const [problem, setProblem] = useState<string>()
  function keep(chosen: Spot) {
    setSpot(chosen)
    if (!isWhole(chosen)) return
    const next = moved(keptMessage(tokens), chosen)
    if (!next) return setProblem(t.sectionFull)
    if (saveButton(next)) onClose()
    else setProblem(t.notSaved)
  }
  if (isMessage) {
    return (
      <Dialog title={section ? t.newPhrase : t.newCard} onClose={onClose}>
        <div className="stack">
          <Sections spot={spot} isPhrase={!!section} onChange={keep} />
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button type="button" className="choice plain" onClick={onClose}>{t.cancel}</button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title={section ? t.whatPhrase : t.whatCard} onClose={onClose}>
      <div className="stack">
        <button type="button" className="choice" onClick={() => setMessage(true)}>
          {t.thisMessage(messageText(tokens, tokenLabel))}
        </button>
        <button type="button" className="choice" onClick={onNew}>
          {t.somethingNew}
        </button>
        <button type="button" className="choice plain" onClick={onClose}>{t.cancel}</button>
      </div>
    </Dialog>
  )
}

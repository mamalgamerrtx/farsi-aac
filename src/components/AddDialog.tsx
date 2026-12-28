import { useState } from 'react'
import { mine } from '../data/categories'
import { messageText, tokenLabel, type Token } from '../lib/grammar'
import { nextPlace } from '../lib/pages'
import { getPersonal, newId, saveButton, type OwnButton, type PersonalButton } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { Dialog } from './Dialog'

interface Props {
  /** The message that is being built. */
  tokens: Token[]
  onNew: () => void
  onClose: () => void
}

/** New buttons start in «دکمه‌های من». There is room for 138 of them. */
const newPlace = () => nextPlace(mine, getPersonal().buttons) ?? { page: 'favorites', place: { row: 1, column_from_right: 1 } }

export const blankButton = (): OwnButton => ({ kind: 'own', id: newId(), ...newPlace(), label: '' })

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

/** Asks what the new button is: the message that is already there, or something new. */
export function AddDialog({ tokens, onNew, onClose }: Props) {
  const t = useTexts()
  const [problem, setProblem] = useState<string>()
  return (
    <Dialog title={t.whatButton} onClose={onClose}>
      <div className="stack">
        <button type="button" className="choice" onClick={() => (saveButton(keptMessage(tokens)) ? onClose() : setProblem(t.notSaved))}>
          {t.thisMessage(messageText(tokens, tokenLabel))}
        </button>
        <button type="button" className="choice" onClick={onNew}>
          {t.somethingNew}
        </button>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button type="button" className="choice plain" onClick={onClose}>{t.cancel}</button>
      </div>
    </Dialog>
  )
}

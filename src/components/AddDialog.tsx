import { useState } from 'react'
import { messageText, tokenLabel, type Token } from '../lib/grammar'
import { newId, saveButton, type OwnButton, type PersonalButton } from '../lib/personal'
import type { Position } from '../data/board'
import { notSaved } from './ButtonDialog'
import { Dialog } from './Dialog'

interface Props {
  page: string
  place: Position
  /** The message that is being built. */
  tokens: Token[]
  onNew: () => void
  onClose: () => void
}

/** New buttons get the color of their folder. */
const typeOf: Record<string, string> = { people: 'person', feelings: 'describing', actions: 'action' }

export const blankButton = (page: string, place: Position): OwnButton => ({
  kind: 'own',
  id: newId(),
  page,
  place,
  label: '',
  type: typeOf[page] ?? 'thing',
})

/** One untouched word becomes a second button for it. Anything else is kept exactly as it was built. */
export function keptMessage(page: string, place: Position, tokens: Token[]): PersonalButton {
  const base = { id: newId(), page, place }
  const [only] = tokens
  if (tokens.length === 1 && only) {
    if (only.kind === 'word') return { ...base, kind: 'word', item: only.id }
    const untouched = only.kind === 'verb' && !only.negative && only.form === only.startForm && only.person === 'I'
    if (untouched && only.form === 'present') return { ...base, kind: 'word', item: only.id }
  }
  return { ...base, kind: 'message', tokens }
}

/** Asks what goes in an empty place: the message that is already in the bar, or something new. */
export function AddDialog({ page, place, tokens, onNew, onClose }: Props) {
  const [problem, setProblem] = useState<string>()
  return (
    <Dialog title="اینجا چی باشه؟" onClose={onClose}>
      <div className="stack">
        <button
          type="button"
          className="choice"
          onClick={() => (saveButton(keptMessage(page, place, tokens)) ? onClose() : setProblem(notSaved))}
        >
          همین پیام: «{messageText(tokens, tokenLabel)}»
        </button>
        <button type="button" className="choice" onClick={onNew}>
          یه دکمه‌ی تازه، با عکس و صدای خودم
        </button>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button type="button" className="control" onClick={onClose}>
          لغو
        </button>
      </div>
    </Dialog>
  )
}

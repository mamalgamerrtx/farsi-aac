import { useState } from 'react'
import { findNames } from '../lib/names'
import { useTexts } from '../lib/texts'

interface Props {
  /** What the person typed, to look for. */
  typed: string
  chosen: string
  disabled: boolean
  onPick: (name: string) => void
}

/** Few enough to take in at a glance. */
const suggestions = 3

/** Common names that the app's voice can say. Typing shows a few that fit, and the whole list is one press away. */
export function NamePicker({ typed, chosen, disabled, onPick }: Props) {
  const t = useTexts()
  const [open, setOpen] = useState(false)
  const found = open ? findNames(typed) : typed.trim() ? findNames(typed).slice(0, suggestions) : []
  const list = found.length > 0 && (
    <div className={open ? 'names all' : 'names'} role="group" aria-label={t.names}>
      {found.map(({ id, label }) => (
        <button key={id} type="button" className="choice" lang="fa" disabled={disabled} aria-pressed={chosen === label} onClick={() => onPick(label)}>{label}</button>
      ))}
    </div>
  )
  return (
    <div className="field">
      {!open && list}
      <button type="button" className="choice" aria-expanded={open} onClick={() => setOpen(!open)}>{t.pickName}</button>
      {/* Opens under its button, so the button stays under the finger that pressed it. */}
      {open && list}
      {open && found.length === 0 && <p className="detail" role="status">{t.notInNames}</p>}
    </div>
  )
}

// These take the place of the steps for a moment. Nothing floats over anything,
// and closing one brings back the same page.
import { type ReactNode } from 'react'
import type { VerbToken } from '../lib/grammar'
import { showButton, usePersonal, type PersonalButton } from '../lib/personal'
import { useTexts } from '../lib/texts'
import { verbChoices, type VerbChoice } from '../lib/verbChoices'

interface PanelProps {
  title: string
  /** Right next to the title. */
  beside?: ReactNode
  /** More buttons beside the way back. */
  tools?: ReactNode
  /** A quiet line over the title. */
  note?: string
  /** Back to the settings, for what was opened there. */
  onBack?: () => void
  /** Without one of these two, the button that opened it closes it, or «خونه» in the settings. */
  onClose?: () => void
  children: ReactNode
}

export function Panel({ title, note, beside, tools, onBack, onClose, children }: PanelProps) {
  const t = useTexts()
  return (
    <main className="panel" aria-label={title}>
      {note && <p className="panel-note" role="status" dir={t.dir}>{note}</p>}
      <div className="panel-top" dir={t.dir}>
        <h2>{title}</h2>
        {beside}
        <i />
        {tools}
        {onBack && <button type="button" onClick={onBack}>{t.backToSettings}</button>}
        {onClose && <button type="button" onClick={onClose}>{t.close}</button>}
      </div>
      {children}
    </main>
  )
}

export function VerbForms({ verb, polite, onChange }: { verb: VerbToken; polite: boolean; onChange: (verb: VerbToken) => void }) {
  const t = useTexts()
  const { forms, people } = verbChoices(verb, polite)
  const button = ({ name: form, on, next, text }: VerbChoice<string>, name: string) => (
    <button key={name} type="button" className="word" data-form={form} aria-pressed={on} aria-label={t.verbForm(name, text)} onClick={() => onChange(next)}>
      <b lang="fa">{text}</b>
      <small dir={t.dir}>{name}</small>
    </button>
  )
  return (
    <div className="forms">
      <div role="group" aria-label={t.verbForms}>{forms.map((choice) => button(choice, t.forms[choice.name]))}</div>
      {people.length > 0 && (
        <div role="group" aria-label={t.forWhom}>{people.map((choice) => button(choice, t.people[choice.name]))}</div>
      )}
    </div>
  )
}

/** Under «کارت تازه بساز», wherever that is. Once there is a name, it shows it. */
export function NameButton({ onName }: { onName: () => void }) {
  const t = useTexts()
  const { name } = usePersonal()
  return <button type="button" className="opens" onClick={onName}>{name ? t.myName(name.text) : t.writeName}</button>
}

/** The person's name, and every card that they made, to change or delete. */
export function MyCards({ polite, onNew, onName, onChange }: { polite: boolean; onNew: () => void; onName: () => void; onChange: (button: PersonalButton) => void }) {
  const t = useTexts()
  const { buttons } = usePersonal()
  return (
    <div className="list" dir={t.dir}>
      <button type="button" className="opens" onClick={onNew}>{t.makeCard}</button>
      <NameButton onName={onName} />
      {buttons.length > 0 && <p>{t.pressToChange}</p>}
      {buttons.map((button) => {
        const shown = showButton(button, polite)
        return shown && <button key={button.id} type="button" className="opens mine" aria-label={t.changeCard(shown.label)} onClick={() => onChange(button)}><bdi lang="fa">{shown.label}</bdi></button>
      })}
    </div>
  )
}

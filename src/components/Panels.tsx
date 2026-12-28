// These take the place of the steps for a moment. Nothing floats over anything,
// and closing one brings back the same page.
import { type ReactNode } from 'react'
import { urgent } from '../data/categories'
import type { Item } from '../data/board'
import { attention } from '../lib/clips'
import type { VerbToken } from '../lib/grammar'
import { showButton, usePersonal, type PersonalButton } from '../lib/personal'
import type { Settings } from '../lib/storage'
import { useTexts } from '../lib/texts'
import { verbChoices, type VerbChoice } from '../lib/verbChoices'
import { FitText } from './FitText'
import { Grid, Word } from './Words'

interface PanelProps {
  title: string
  /** More buttons beside «بستن». */
  tools?: ReactNode
  /** Left out when the panel has its own way back. */
  onClose?: () => void
  children: ReactNode
}

export function Panel({ title, tools, onClose, children }: PanelProps) {
  const t = useTexts()
  return (
    <main className={onClose ? 'panel' : 'panel plain'} aria-label={title}>
      <div className="panel-top" dir={t.dir}>
        <h2>{title}</h2>
        {tools}
        {onClose && <button type="button" onClick={onClose}>{t.close}</button>}
      </div>
      {children}
    </main>
  )
}

interface UrgentProps {
  settings: Settings
  isPhone: boolean
  onWord: (item: Item) => void
  onAttention: () => void
}

/** Always speaks at once, whatever the settings say. */
export function Urgent({ settings, isPhone, onWord, onAttention }: UrgentProps) {
  return (
    <Grid columns={isPhone ? 2 : 3} rows={isPhone ? 3 : 2}>
      {urgent.map((item) => <Word key={item.id} item={item} settings={settings} onPress={() => onWord(item)} />)}
      <button type="button" className="word" lang="fa" onClick={onAttention}><FitText text={attention.text} /></button>
    </Grid>
  )
}

export function VerbForms({ verb, polite, onChange }: { verb: VerbToken; polite: boolean; onChange: (verb: VerbToken) => void }) {
  const t = useTexts()
  const { forms, people } = verbChoices(verb, polite)
  const button = ({ on, next, text }: VerbChoice<string>, name: string) => (
    <button key={name} type="button" className="word" aria-pressed={on} aria-label={t.verbForm(name, text)} onClick={() => onChange(next)}>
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

/** Every button that the person made, to change or delete. */
export function MyButtons({ polite, onNew, onChange }: { polite: boolean; onNew: () => void; onChange: (button: PersonalButton) => void }) {
  const t = useTexts()
  const { buttons } = usePersonal()
  return (
    <div className="list" dir={t.dir}>
      <button type="button" className="opens" onClick={onNew}>{t.makeButton}</button>
      {buttons.length > 0 && <p>{t.pressToChange}</p>}
      {buttons.map((button) => {
        const shown = showButton(button, polite)
        return shown && <button key={button.id} type="button" className="opens mine" aria-label={t.changeButton(shown.label)} onClick={() => onChange(button)}><bdi lang="fa">{shown.label}</bdi></button>
      })}
    </div>
  )
}

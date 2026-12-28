// These take the place of the steps for a moment. Nothing floats over anything,
// and closing one brings back the same page.
import { type ReactNode } from 'react'
import { urgent } from '../data/categories'
import type { Item } from '../data/board'
import { attention } from '../lib/clips'
import { applySlot, people, verbText, withPerson, type VerbToken } from '../lib/grammar'
import { showButton, usePersonal, type PersonalButton } from '../lib/personal'
import type { Settings } from '../lib/storage'
import { FitText } from './FitText'
import { Grid, Word } from './Words'

interface PanelProps {
  title: string
  /** More buttons beside «بستن». */
  tools?: ReactNode
  onClose: () => void
  children: ReactNode
}

export function Panel({ title, tools, onClose, children }: PanelProps) {
  return (
    <main className="panel" aria-label={title}>
      <div className="panel-top">
        <h2>{title}</h2>
        {tools}
        <button type="button" onClick={onClose}>بستن</button>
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
      <button type="button" className="word" onClick={onAttention}><FitText text={attention.text} /></button>
    </Grid>
  )
}

const forms = [
  { slot: 'negative', name: 'منفی' },
  { slot: 'past', name: 'گذشته' },
  { slot: 'that_form', name: 'بعد از می‌خوام' },
  { slot: 'command', name: 'به کسی بگو' },
] as const

export function VerbForms({ verb, polite, onChange }: { verb: VerbToken; polite: boolean; onChange: (verb: VerbToken) => void }) {
  const form = (name: string, next: VerbToken | undefined, on: boolean) => {
    if (!next) return null
    const text = verbText(on ? verb : next)
    return (
      <button key={name} type="button" className="word" aria-pressed={on} aria-label={`${name}: ${text}`} onClick={() => onChange(next)}>
        <b>{text}</b>
        <small>{name}</small>
      </button>
    )
  }
  const forYou = withPerson(verb, 'you')
  const forThem = withPerson(verb, 'he_she')
  // «باید» is the same for everyone.
  const hasPeople = !!forYou && !!forThem && verbText(forYou) !== verbText(forThem)
  return (
    <div className="forms">
      <div role="group" aria-label="شکل فعل">
        {forms.map(({ slot, name }) =>
          form(name, applySlot(verb, slot, polite), slot === 'negative' ? verb.negative : verb.form === slot))}
      </div>
      {hasPeople && (
        <div role="group" aria-label="برای کی">
          {people.map(({ person, label }) => form(label, withPerson(verb, person), verb.person === person))}
        </div>
      )}
    </div>
  )
}

export type MenuChoice = 'keyboard' | 'history' | 'buttons' | 'name' | 'settings'

export function Menu({ onChoose }: { onChoose: (choice: MenuChoice) => void }) {
  const { name } = usePersonal()
  const choices: [MenuChoice, string][] = [
    ['keyboard', 'کیبورد'],
    ['history', 'تاریخچه'],
    ['buttons', 'دکمه‌های من'],
    ['name', name ? `اسم من: ${name.text}` : 'اسم من رو بنویس'],
    ['settings', 'بیشتر'],
  ]
  return (
    <div className="list">
      {choices.map(([choice, label]) => <button key={choice} type="button" className="opens" onClick={() => onChoose(choice)}>{label}</button>)}
    </div>
  )
}

/** Every button that the person made, to change or delete. */
export function MyButtons({ polite, onNew, onChange }: { polite: boolean; onNew: () => void; onChange: (button: PersonalButton) => void }) {
  const { buttons } = usePersonal()
  return (
    <div className="list">
      <button type="button" className="opens" onClick={onNew}>دکمه‌ی تازه بساز</button>
      {buttons.length > 0 && <p>برای عوض کردن، یکی رو بزن.</p>}
      {buttons.map((button) => {
        const shown = showButton(button, polite)
        return shown && <button key={button.id} type="button" className="opens mine" aria-label={`تغییر ${shown.label}`} onClick={() => onChange(button)}>{shown.label}</button>
      })}
    </div>
  )
}
